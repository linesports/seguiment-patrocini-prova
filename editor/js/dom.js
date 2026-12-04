/* Ajudes de l'editor: elements creats a mà i caselles lligades a un objecte de dades.
   Cada casella escriu directament a l'objecte i avisa ED.canvi(). (h() ve de l'editor de 07.) */
(function () {
  const N = window.NUCLI;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  let comptador = 0;
  const idUnic = (p = 'c') => `${p}-${(++comptador).toString(36)}`;
  const uid = (p) => `${p}-${(crypto.randomUUID ? crypto.randomUUID() : String(Math.random())).replace(/\D/g, '').slice(0, 8)}`;
  const PROPIETATS = new Set(['value', 'checked', 'hidden', 'disabled', 'selected', 'open', 'multiple']);

  /** h('div.classe', { atributs }, ...fills). Les claus on* són escoltadors. */
  function h(etiqueta, props, ...fills) {
    const [tag, ...classes] = etiqueta.split('.');
    const el = document.createElement(tag || 'div');
    if (classes.length) el.classList.add(...classes);
    if (props == null || typeof props !== 'object' || props instanceof Node || Array.isArray(props)) {
      if (props != null) fills.unshift(props);
      props = {};
    }
    for (const f of fills.flat(Infinity)) if (f != null && f !== false) el.append(f instanceof Node ? f : String(f));
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.classList.add(...String(v).split(/\s+/).filter(Boolean));
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (PROPIETATS.has(k)) el[k] = v;
      else el.setAttribute(k, v === true ? '' : String(v));
    }
    return el;
  }

  const canvi = () => window.ED.canvi();

  /** Casella amb etiqueta i ajuda. */
  function camp(etiqueta, control, o = {}) {
    if (!control.id) control.id = idUnic('camp');
    const nota = o.ajuda ? h('span.ajuda', { id: `${control.id}-a` }, o.ajuda) : null;
    if (nota) control.setAttribute('aria-describedby', nota.id);
    return h('div', { class: `camp ${o.classe || ''}` }, h('label', { for: control.id }, etiqueta), control, nota);
  }

  function lliga(el, obj, clau, o, llegeix) {
    if (o.f) el.dataset.f = o.f;
    el.addEventListener('input', () => {
      const v = llegeix();
      if (v === undefined) return;
      obj[clau] = v;
      if (o.despres) o.despres(v);
      canvi();
    });
    if (o.repinta) el.addEventListener('change', () => window.ED.pinta());
    return el;
  }

  /** Text d'una línia. o: { placeholder, max, f, despres, repinta } */
  function entrada(obj, clau, o = {}) {
    const el = h('input', { type: 'text', value: obj[clau] == null ? '' : obj[clau], placeholder: o.placeholder, maxlength: o.max });
    return lliga(el, obj, clau, o, () => el.value);
  }
  function area(obj, clau, o = {}) {
    const el = h('textarea', { rows: o.files || 3, placeholder: o.placeholder });
    el.value = obj[clau] == null ? '' : obj[clau];
    return lliga(el, obj, clau, o, () => el.value);
  }
  function data(obj, clau, o = {}) {
    const el = h('input', { type: 'date', value: obj[clau] || '', min: o.min, max: o.max });
    return lliga(el, obj, clau, o, () => el.value);
  }
  /** Desplegable. Si el valor actual no és a la llista, hi afegeix «— Tria —» perquè no en sembli triat cap. */
  function tria(obj, clau, opcions, o = {}) {
    const ara = String(obj[clau] == null ? '' : obj[clau]);
    const llista = opcions.some(([v]) => String(v) === ara) ? opcions : [[ara, '— Tria —'], ...opcions];
    const el = h('select', llista.map(([v, t]) => h('option', { value: v, selected: ara === String(v) }, t)));
    return lliga(el, obj, clau, o, () => el.value);
  }
  function casella(obj, clau, text, o = {}) {
    const el = h('input', { type: 'checkbox', checked: !!obj[clau] });
    lliga(el, obj, clau, o, () => el.checked);
    return h('label.casella', el, h('span', text));
  }

  /** «12.400» o «7,2» → número; buit → null; il·legible → NaN */
  function llegeixNumero(text, decimals) {
    const s = String(text).trim().replace(/\s/g, '');
    if (!s) return null;
    // amb decimals (km, coordenades) no hi ha milers: el punt i la coma són el separador decimal
    if (decimals) return /^-?\d+([.,]\d+)?$/.test(s) ? Number(s.replace(',', '.')) : NaN;
    return /^\d{1,3}(\.\d{3})+$|^\d+$/.test(s) ? Number(s.replace(/\./g, '')) : NaN;
  }
  const escriuNumero = (v, decimals) => (v == null || v === '' ? '' : decimals ? N.dec(v) : N.fmt(v));

  /** Xifra. Un valor il·legible no s'escriu a les dades: la casella queda marcada fins que es corregeix. */
  function numero(obj, clau, o = {}) {
    const el = h('input.num', { type: 'text', inputmode: o.decimals ? 'decimal' : 'numeric', value: escriuNumero(obj[clau], o.decimals), placeholder: o.placeholder });
    lliga(el, obj, clau, o, () => {
      const v = llegeixNumero(el.value, o.decimals);
      if (Number.isNaN(v)) { el.setAttribute('aria-invalid', 'true'); el.title = 'Escriu només un número'; return undefined; }
      el.removeAttribute('aria-invalid'); el.removeAttribute('title');
      return v;
    });
    el.addEventListener('blur', () => { if (!el.hasAttribute('aria-invalid')) el.value = escriuNumero(obj[clau], o.decimals); });
    return el;
  }

  const boto = (text, onclick, o = {}) => h('button', { type: 'button', class: `boto ${o.classe || ''}`, onclick, disabled: o.disabled, title: o.title, 'aria-label': o.aria, dataset: o.f ? { f: o.f } : undefined }, text);
  const enllac = (text, onclick, o = {}) => h('button', { type: 'button', class: `enllac ${o.classe || ''}`, onclick, disabled: o.disabled, 'aria-label': o.aria }, text);

  /** Mou un element d'una llista una posició amunt o avall. */
  function mou(llista, i, pas) {
    const j = i + pas;
    if (j < 0 || j >= llista.length) return false;
    [llista[i], llista[j]] = [llista[j], llista[i]];
    return true;
  }

  /** Avís breu a peu de pantalla. */
  let rellotge = 0;
  function avisa(text, error) {
    const el = $('#avis');
    el.textContent = text;
    el.className = `avis vist${error ? ' error' : ''}`;
    clearTimeout(rellotge);
    rellotge = setTimeout(() => { el.className = 'avis'; }, error ? 9000 : 4500);
  }

  /** Confirmació amb el diàleg de la pàgina. Torna una promesa amb true o false. */
  function confirma({ titol, cos, accepta = 'D’acord', perill }) {
    return new Promise((resol) => {
      const d = $('#dialeg');
      const tanca = (v) => { d.close(); resol(v); };
      d.replaceChildren(
        h('h2', titol),
        h('div.dialeg-cos', cos),
        h('div.dialeg-peu', boto('Cancel·la', () => tanca(false)), boto(accepta, () => tanca(true), { classe: perill ? 'perill' : 'principal' })),
      );
      d.oncancel = () => resol(false);
      d.showModal();
    });
  }

  /** Demana un o més textos curts. Torna { clau: valor } o null si es cancel·la. */
  function demana({ titol, text, camps, accepta = 'Afegeix' }) {
    return new Promise((resol) => {
      const d = $('#dialeg');
      const valors = Object.fromEntries(camps.map((c) => [c.clau, c.valor || '']));
      const tanca = (v) => { d.close(); resol(v); };
      const ok = () => { if (camps.every((c) => c.opcional || N.net(valors[c.clau]))) tanca(Object.fromEntries(Object.entries(valors).map(([k, v]) => [k, N.net(v)]))); };
      const form = h('form', { onsubmit: (ev) => { ev.preventDefault(); ok(); } },
        h('h2', titol), text ? h('p.dialeg-text', text) : null,
        camps.map((c) => { const el = h('input', { type: 'text', value: valors[c.clau], placeholder: c.placeholder, required: !c.opcional }); el.addEventListener('input', () => { valors[c.clau] = el.value; }); return camp(c.etiqueta, el, { ajuda: c.ajuda }); }),
        h('div.dialeg-peu', boto('Cancel·la', () => tanca(null)), h('button.boto.principal', { type: 'submit' }, accepta)));
      d.replaceChildren(form);
      d.oncancel = () => resol(null);
      d.showModal();
    });
  }

  /** Bloc que es torna a calcular a cada canvi (xifres, avisos). No hi posis caselles: perdrien el focus. */
  function viu(fn, etiqueta = 'div.viu') {
    const el = h(etiqueta);
    const pinta = () => {
      const x = fn();
      el.replaceChildren(...[].concat(x == null || x === false ? [] : x).flat(Infinity).filter((v) => v != null && v !== false));
    };
    pinta();
    window.ED.vius.push(pinta);
    return el;
  }

  /** Bloc desplegable que recorda si era obert quan la pantalla es torna a pintar. */
  function detalls(id, resum, fills, o = {}) {
    const oberts = window.ED.sel.oberts;
    const d = h('details', { class: o.classe, open: oberts.has(id), dataset: { f: id } }, h('summary', resum), h('div.detalls-cos', fills));
    d.addEventListener('toggle', () => { if (d.open) oberts.add(id); else oberts.delete(id); });
    return d;
  }

  /** «D'on surt»: una xifra calculada i les entrades que la sumen, cadascuna amb enllaç per corregir-la. */
  function surt(id, resum, files, nota) {
    return detalls(id, [h('span.surt-xifra', resum), h('span.surt-obre', 'D’on surt')],
      [nota ? h('p.ajuda', nota) : null,
        files.length ? h('ul.surt-llista', files.map((f) => h('li', f.ves ? enllac(f.text, () => window.ED.ves(f.ves)) : h('span', f.text), h('b', f.valor)))) : h('p.ajuda', 'Cap entrada.')],
      { classe: 'surt' });
  }

  /** Llista d'avisos de la revisió (bloqueja, avisa, nota), amb «Ves-hi» si cal. */
  function avisos(items, o = {}) {
    if (!items.length) return null;
    const NOM = { bloqueja: 'Impedeix publicar', avisa: 'Avís', nota: 'Nota' };
    return h('ul.avisos', items.map((x) => h('li', { class: x.nivell }, h('span.avis-nivell', NOM[x.nivell]), h('span.avis-text', x.text), o.ves && x.ves ? enllac('Ves-hi', () => window.ED.ves(x.ves)) : null)));
  }

  window.U = { N, $, $$, h, idUnic, uid, camp, entrada, area, data, tria, casella, numero, boto, enllac, mou, avisa, confirma, demana, viu, detalls, surt, avisos, llegeixNumero, escriuNumero };
})();
