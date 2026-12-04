/* Fotografies i vídeo. El procés ve de l'editor de 07:
   - les fotografies es redueixen a 2.000 px i es tornen a codificar: el fitxer que es desa no porta
     EXIF ni la localització del mòbil;
   - els vídeos els recodifica el servidor sense metadades i en treu la imatge de portada;
     si no pot, se'n treu un fotograma aquí o el PM en tria una. */
(function () {
  const { N, h, camp, entrada, data, casella, boto, enllac, mou, avisa } = window.U;
  const ED = window.ED;
  const IMATGE_MAX = 2000;
  const ACCEPTA = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif,video/mp4,video/quicktime,.mov,.mp4';
  const aBlob = (canvas, tipus, q) => new Promise((r) => canvas.toBlob(r, tipus, q));
  const esHeic = (f) => /hei[cf]/i.test(f.type || '') || /\.hei[cf]$/i.test(f.name || '');
  const esVideo = (f) => /^video\//.test(f.type || '') || /\.(mov|mp4)$/i.test(f.name || '');
  const url = (src) => (src ? `../${src}` : '');

  async function llegeix(blob) {
    try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch { /* es prova amb <img> */ }
    const u = URL.createObjectURL(blob);
    const img = new Image();
    img.src = u;
    try { await img.decode(); return img; } finally { setTimeout(() => URL.revokeObjectURL(u), 5000); }
  }

  /** Redueix i torna a codificar una imatge. */
  async function prepara(fitxer, max = IMATGE_MAX) {
    let font;
    try {
      font = await llegeix(fitxer);
    } catch {
      if (!esHeic(fitxer)) throw new Error('Tria una fotografia JPEG, PNG, WebP o HEIC.');
      font = await llegeix(await ED.api('POST', 'converteix', fitxer)); // HEIC: el converteix l'ordinador
    }
    const w0 = font.width || font.naturalWidth;
    const h0 = font.height || font.naturalHeight;
    const e = Math.min(1, max / Math.max(w0, h0));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w0 * e);
    canvas.height = Math.round(h0 * e);
    canvas.getContext('2d').drawImage(font, 0, 0, canvas.width, canvas.height);
    if (font.close) font.close();
    let blob = await aBlob(canvas, 'image/webp', 0.82);
    if (!blob || blob.type !== 'image/webp') blob = await aBlob(canvas, 'image/jpeg', 0.85);
    if (!blob) throw new Error('No s’ha pogut preparar la fotografia.');
    return { blob, w: canvas.width, h: canvas.height, ext: blob.type === 'image/webp' ? 'webp' : 'jpg' };
  }
  async function pujaImatge(fitxer, max) {
    const p = await prepara(fitxer, max);
    const r = await ED.api('POST', 'fitxer', p.blob, `&ext=${p.ext}`);
    return { src: r.src, amplada: p.w, alcada: p.h, mida: r.mida };
  }

  // Fotograma d'un vídeo llegit pel navegador (≈0,5 s). Si el còdec no es pot llegir, torna null.
  function fotograma(fitxer) {
    return new Promise((resol) => {
      const video = document.createElement('video');
      const u = URL.createObjectURL(fitxer);
      let fet = false;
      const acaba = (x) => { if (fet) return; fet = true; clearTimeout(rellotge); video.removeAttribute('src'); video.load(); URL.revokeObjectURL(u); resol(x || null); };
      const rellotge = setTimeout(() => acaba(null), 5000);
      const captura = () => {
        try {
          const w = video.videoWidth;
          const alt = video.videoHeight;
          if (!w || !alt) return acaba(null);
          const e = Math.min(1, 1280 / Math.max(w, alt));
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(w * e);
          canvas.height = Math.round(alt * e);
          canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
          canvas.toBlob((blob) => acaba(blob ? { blob, w: canvas.width, h: canvas.height, ext: blob.type === 'image/webp' ? 'webp' : 'jpg' } : null), 'image/webp', 0.8);
        } catch { acaba(null); }
      };
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';
      video.addEventListener('error', () => acaba(null));
      video.addEventListener('loadedmetadata', () => {
        const d = video.duration;
        video.addEventListener('seeked', () => setTimeout(captura, 250), { once: true });
        try { video.currentTime = Number.isFinite(d) && d > 0 ? Math.min(0.5, d / 2) : 0; } catch { acaba(null); }
      }, { once: true });
      video.src = u;
    });
  }
  const mides = (src) => new Promise((resol) => { const i = new Image(); i.onload = () => resol({ amplada: i.naturalWidth, alcada: i.naturalHeight }); i.onerror = () => resol({}); i.src = url(src); });

  async function pujaVideo(fitxer) {
    const ext = fitxer.type === 'video/quicktime' || /\.mov$/i.test(fitxer.name || '') ? 'mov' : 'mp4';
    const r = await ED.api('POST', 'video', fitxer, `&ext=${ext}`);
    const item = { tipus: 'video', src: r.src, poster: r.poster || '', alt: '', peu: '', publica: true };
    if (item.poster) Object.assign(item, await mides(item.poster));
    else {
      const f = await fotograma(fitxer);
      if (f) { const p = await ED.api('POST', 'fitxer', f.blob, `&ext=${f.ext}`); item.poster = p.src; item.amplada = f.w; item.alcada = f.h; }
    }
    const notes = [];
    if (!r.net) notes.push('no s’ha pogut recodificar: es desa tal com és, amb les seves metadades');
    if (!item.poster) notes.push('falta la imatge de portada');
    return { item, nota: notes.join('; ') };
  }

  /**
   * Galeria editable d'una acció o d'un suport.
   * o.troba()   torna l'objecte que té la llista «mitjans» (es torna a buscar perquè «Desfés» el pot haver canviat)
   * o.portada   { es(m), posa(m) } si les fotografies poden ser portada de la quinzena
   * o.ambData   les fotografies de suport porten la data en què es van fer
   */
  function galeria(o) {
    const amo = o.troba();
    const llista = (amo && amo.mitjans) || [];
    const estat = h('p.galeria-estat', { role: 'status' });
    const tria = h('input', { type: 'file', accept: ACCEPTA, multiple: true, hidden: true, dataset: { f: 'fitxers' } });
    tria.addEventListener('change', () => { afegeix([...tria.files]); tria.value = ''; });

    async function afegeix(fitxers) {
      if (!fitxers.length) return;
      ED.processant++;
      const errors = [];
      const notes = [];
      let n = 0;
      for (const f of fitxers) {
        estat.textContent = `Preparant ${f.name || 'el fitxer'} (${++n} de ${fitxers.length})…${esVideo(f) ? ' Un vídeo pot trigar una mica.' : ''}`;
        try {
          let item;
          if (esVideo(f)) { const r = await pujaVideo(f); item = r.item; if (r.nota) notes.push(`${f.name}: ${r.nota}`); } else { const r = await pujaImatge(f); item = { tipus: 'imatge', src: r.src, alt: '', peu: '', amplada: r.amplada, alcada: r.alcada, publica: true }; }
          if (o.ambData) item.data = '';
          const ara = o.troba();
          if (!ara) throw new Error('L’element ja no existeix.');
          (ara.mitjans = ara.mitjans || []).push(item);
          ED.canvi();
        } catch (e) {
          errors.push(`${f.name || 'fitxer'}: ${e.message}`);
        }
      }
      ED.processant--;
      ED.pinta();
      if (errors.length) avisa(`No s’ha pogut afegir ${errors.join(' · ')}`, true);
      else if (notes.length) avisa(`Afegit. Atenció: ${notes.join(' · ')}.`, true);
      else avisa(`${fitxers.length === 1 ? 'Fitxer afegit' : `${fitxers.length} fitxers afegits`}, reduït${fitxers.length === 1 ? '' : 's'} i sense localització. Escriu-ne el text alternatiu.`);
    }

    async function posaPortada(m, fitxer) {
      ED.processant++;
      try {
        let blob = fitxer;
        if (!blob) blob = await ED.api('POST', 'fotograma', null, `&src=${encodeURIComponent(m.src)}`);
        const r = await pujaImatge(blob, 1280);
        m.poster = r.src; m.amplada = r.amplada; m.alcada = r.alcada;
        ED.canvi();
      } catch (e) { avisa(`No s’ha pogut posar la imatge de portada: ${e.message}`, true); }
      ED.processant--;
      ED.pinta();
    }

    const peca = (m, i) => {
      const video = m.tipus === 'video';
      const mini = video ? m.poster : m.src;
      const alt = entrada(m, 'alt', { placeholder: video ? 'Descriu què es veu al vídeo' : 'Descriu què es veu a la fotografia', f: `alt-${i}` });
      const marca = () => (N.net(m.alt) || m.publica === false ? alt.removeAttribute('aria-invalid') : alt.setAttribute('aria-invalid', 'true'));
      alt.addEventListener('input', marca);
      marca();
      const fitxerPortada = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/heic,.heic', hidden: true });
      fitxerPortada.addEventListener('change', () => fitxerPortada.files[0] && posaPortada(m, fitxerPortada.files[0]));
      const esPortada = o.portada && !video && o.portada.es(m);
      return h('li.peca', { class: m.publica === false ? 'amagada' : '' },
        h('div.peca-mini', mini ? h('img', { src: url(mini), alt: '', loading: 'lazy' }) : h('span', 'Sense portada'), video ? h('i', 'Vídeo') : null, esPortada ? h('b', 'Portada') : null),
        h('div.peca-camps',
          camp('Text alternatiu', alt, { ajuda: 'Per a qui no veu la imatge. Cal per publicar.' }),
          camp('Peu (opcional)', entrada(m, 'peu', { placeholder: 'Què, on o crèdit' })),
          o.ambData ? camp('Feta el (opcional)', data(m, 'data'), { ajuda: 'Si hi poses data, surt a la web a partir d’aquella quinzena.' }) : null,
          video && !m.poster ? h('p.peca-falta', 'Aquest vídeo no té imatge de portada. ',
            ED.eines.ffmpeg ? enllac('Treu-la del vídeo', () => posaPortada(m, null)) : null, ED.eines.ffmpeg ? ' o ' : null, enllac('tria una fotografia', () => fitxerPortada.click()), fitxerPortada) : null,
          h('div.peca-peu',
            casella(m, 'publica', 'Surt a la web', { repinta: true }),
            o.portada && !video && m.publica !== false ? (esPortada ? h('span.peca-portada', 'És la portada de la quinzena') : enllac('Fes-la portada de la quinzena', () => o.portada.posa(m))) : null)),
        h('div.peca-ordre',
          boto('↑', () => { if (mou(llista, i, -1)) { ED.canvi(); ED.pinta(); } }, { disabled: i === 0, aria: 'Puja-la' }),
          boto('↓', () => { if (mou(llista, i, 1)) { ED.canvi(); ED.pinta(); } }, { disabled: i === llista.length - 1, aria: 'Baixa-la' }),
          boto('Treu', () => { llista.splice(i, 1); ED.canvi(); ED.pinta(); avisa('Fitxer tret. Pots desfer-ho amb «Desfés».'); }, { classe: 'discret' })));
    };
    // «publica» pot no existir a dades antigues: sense el camp, surt.
    for (const m of llista) if (m.publica === undefined) m.publica = true;

    const zona = h('div.galeria',
      llista.length ? h('ol.peces', llista.map(peca)) : h('p.ajuda', o.buit || 'Encara no hi ha cap fotografia.'),
      h('div.galeria-peu', boto('Afegeix fotografies o vídeo', () => tria.click(), { f: 'afegeix-fitxers' }), tria, h('span.ajuda', 'JPEG, PNG, HEIC, MP4 o MOV. Es redueixen i se’n treu la localització. També les pots arrossegar aquí.')),
      estat);
    zona.addEventListener('dragover', (ev) => { ev.preventDefault(); zona.classList.add('sobre'); });
    zona.addEventListener('dragleave', () => zona.classList.remove('sobre'));
    zona.addEventListener('drop', (ev) => { ev.preventDefault(); zona.classList.remove('sobre'); afegeix([...ev.dataTransfer.files]); });
    return zona;
  }

  window.U.galeria = galeria;
  window.U.pujaImatge = pujaImatge;
  window.U.urlMitja = url;
})();
