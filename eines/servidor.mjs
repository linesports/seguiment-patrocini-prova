// Servidor local de l'editor del PM. Sense dependències: només cal Node.
//   node eines/servidor.mjs [--port 5291] [--obre]
// Serveix l'editor (/editor/) i la web, desa l'esborrany, guarda les fotografies i publica.
// Només escolta a 127.0.0.1: no és un servidor per a internet.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { execFile, exec } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ARREL = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DADES = path.join(ARREL, 'dades');
const SORTIDA = path.join(ARREL, 'sortida');
await import(pathToFileURL(path.join(ARREL, 'js', 'nucli.js')).href);
const N = globalThis.NUCLI;

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const PORT = +arg('--port', 5291);

/* ---------- disc ---------- */
const llegeix = (f, defecte = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return defecte; } };
function escriu(f, contingut) { // escriptura atòmica: mai no queda un fitxer a mitges
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, contingut);
  fs.renameSync(tmp, f);
}
const json = (x) => JSON.stringify(x, null, 1) + '\n';
const idValid = (s) => typeof s === 'string' && /^[a-z0-9][a-z0-9-]{0,40}$/.test(s);
const dirMarca = (m) => path.join(DADES, 'marques', m);
const fComu = path.join(DADES, 'comu.json');
const fDoc = (m) => path.join(dirMarca(m), 'esborrany.json');
const fPublicat = (m) => path.join(dirMarca(m), 'publicat.json');
const fVersio = (m, id) => path.join(dirMarca(m), 'versions', `${id}.json`);
const config = () => ({ marcaPrincipal: '', desplegament: { ordre: '' }, ...llegeix(path.join(DADES, 'config.json'), {}) });
const marques = () => {
  try {
    return fs.readdirSync(path.join(DADES, 'marques')).filter((m) => idValid(m) && fs.existsSync(fDoc(m)))
      .map((m) => ({ id: m, nom: (llegeix(fDoc(m), {}).marca || {}).nom || m }));
  } catch { return []; }
};
const te = (ordre) => new Promise((r) => execFile('/usr/bin/which', [ordre], (e) => r(!e)));
const EINES = { sips: await te('sips'), ffmpeg: await te('ffmpeg') };

/* ---------- versions i publicació ---------- */
function versions(m) {
  let noms = [];
  try { noms = fs.readdirSync(path.join(dirMarca(m), 'versions')).filter((f) => f.endsWith('.json')); } catch { /* cap versió encara */ }
  const actual = (llegeix(fPublicat(m)) || {}).versio;
  return noms.map((f) => llegeix(path.join(dirMarca(m), 'versions', f))).filter(Boolean)
    .map((v) => ({ id: v.id, quan: v.quan, quinzena: v.quinzena, resum: v.resum, actual: v.id === actual }))
    .sort((a, b) => b.id.localeCompare(a.id));
}
function publicat(m) {
  const p = llegeix(fPublicat(m));
  const v = p && llegeix(fVersio(m, p.versio));
  return v ? { versio: v.id, quan: v.quan, activada: p.activada, font: v.font } : null;
}

const CODI = ['index.html', 'css/estil.css', 'js/nucli.js', 'js/model.js', 'js/vistes.js', 'js/app.js'];
const capcalera = (v) => `// Versió publicada el ${v.quan}. La genera l’editor en publicar: no l’editis a mà.\nwindow.DADES = `;

/** Fa que una versió sigui la que veu el client: js/dades.js i la carpeta sortida/<marca>/. */
function activa(m, id) {
  const v = llegeix(fVersio(m, id));
  if (!v) throw new Error('No trobo aquesta versió.');
  const dades = capcalera(v) + json(v.dades).trimEnd() + ';\n';
  // carpeta de sortida: només el que ha de pujar al servidor (ni esborranys, ni editor, ni eines)
  const nova = path.join(SORTIDA, `.${m}-nova`);
  const desti = path.join(SORTIDA, m);
  fs.rmSync(nova, { recursive: true, force: true });
  const copia = (rel) => {
    const de = path.join(ARREL, rel);
    if (!fs.existsSync(de)) return false;
    fs.mkdirSync(path.dirname(path.join(nova, rel)), { recursive: true });
    fs.cpSync(de, path.join(nova, rel), { recursive: true });
    return true;
  };
  CODI.forEach(copia);
  copia('recursos/fonts');
  const falten = N.fitxers(v.dades).filter((f) => !f.startsWith('recursos/') || f.includes('..') || !copia(f));
  escriu(path.join(nova, 'js', 'dades.js'), dades);
  fs.rmSync(desti, { recursive: true, force: true });
  fs.renameSync(nova, desti);
  if (config().marcaPrincipal === m) escriu(path.join(ARREL, 'js', 'dades.js'), dades);
  escriu(fPublicat(m), json({ versio: id, activada: new Date().toISOString() }));
  return { versio: id, falten };
}

function publica(m) {
  const comu = llegeix(fComu);
  const doc = llegeix(fDoc(m));
  const errors = N.valida(comu, doc);
  if (errors.length) return { estat: 409, cos: { error: 'Les dades no tenen el format esperat.', bloqueja: errors } };
  const pub = publicat(m);
  const bloqueja = N.revisa(comu, doc, pub && pub.font).filter((x) => x.nivell === 'bloqueja');
  if (bloqueja.length) return { estat: 409, cos: { error: 'Hi ha punts que impedeixen publicar.', bloqueja: bloqueja.map((x) => x.text) } };
  const dades = N.publicable(comu, doc);
  const abans = pub ? N.publicable(pub.font.comu, pub.font.doc) : null;
  if (abans && N.igual(abans, dades)) return { estat: 409, cos: { error: 'No hi ha cap canvi respecte de la versió publicada.' } };
  const ara = new Date();
  const id = ara.toISOString().slice(0, 19).replace(/:/g, '-');
  const versio = { id, quan: ara.toISOString(), quinzena: doc.quinzena, resum: N.canvis(abans, dades), dades, font: { comu, doc } };
  escriu(fVersio(m, id), json(versio));
  return { estat: 200, cos: { ...activa(m, id), resum: versio.resum } };
}

/* ---------- peticions ---------- */
const TIPUS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.otf': 'font/otf', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8' };

function cos(req, limit) {
  return new Promise((resol, rebutja) => {
    const parts = [];
    let mida = 0;
    req.on('data', (c) => { mida += c.length; if (mida > limit) { rebutja(new Error('Fitxer massa gran.')); req.destroy(); } else parts.push(c); });
    req.on('end', () => resol(Buffer.concat(parts)));
    req.on('error', rebutja);
  });
}
const respon = (res, estat, x) => { res.writeHead(estat, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(x)); };

function estatic(req, res, ruta) {
  let rel = decodeURIComponent(ruta);
  if (rel.endsWith('/')) rel += 'index.html';
  const fitxer = path.join(ARREL, rel);
  if (!fitxer.startsWith(ARREL + path.sep) || /^\/(dades|eines)\//.test(rel) || !fs.existsSync(fitxer) || !fs.statSync(fitxer).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('No hi és.');
  }
  const mida = fs.statSync(fitxer).size;
  const cap = { 'Content-Type': TIPUS[path.extname(fitxer).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes' };
  const rang = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (rang && (rang[1] || rang[2])) {
    const ini = rang[1] ? +rang[1] : Math.max(0, mida - +rang[2]);
    const fi = rang[1] && rang[2] ? Math.min(+rang[2], mida - 1) : mida - 1;
    if (ini > fi || ini >= mida) { res.writeHead(416, { 'Content-Range': `bytes */${mida}` }); return res.end(); }
    res.writeHead(206, { ...cap, 'Content-Range': `bytes ${ini}-${fi}/${mida}`, 'Content-Length': fi - ini + 1 });
    return fs.createReadStream(fitxer, { start: ini, end: fi }).pipe(res);
  }
  res.writeHead(200, { ...cap, 'Content-Length': mida });
  fs.createReadStream(fitxer).pipe(res);
}

const temporal = (ext) => path.join(os.tmpdir(), `quadern-${crypto.randomBytes(6).toString('hex')}${ext}`);
const executa = (ordre, args, espera = 60000) => new Promise((resol, rebutja) => execFile(ordre, args, { timeout: espera }, (e) => (e ? rebutja(e) : resol())));

async function api(req, res, url) {
  const ruta = url.pathname.slice(5);
  const m = url.searchParams.get('marca') || config().marcaPrincipal || (marques()[0] || {}).id;
  if (!idValid(m) || !fs.existsSync(fDoc(m))) return respon(res, 404, { error: `No hi ha dades de la marca «${m}».` });

  if (req.method === 'GET' && ruta === 'estat') {
    const comu = llegeix(fComu);
    const doc = llegeix(fDoc(m));
    const c = config();
    return respon(res, 200, {
      marca: m, marques: marques(), comu, doc, errors: N.valida(comu, doc),
      publicat: publicat(m), versions: versions(m), eines: EINES,
      config: { principal: c.marcaPrincipal === m, puja: !!(c.desplegament && c.desplegament.ordre), sortida: path.join(SORTIDA, m) },
    });
  }

  if (req.method === 'PUT' && ruta === 'esborrany') {
    const x = JSON.parse((await cos(req, 20e6)).toString('utf8'));
    if (!x.doc || !x.doc.marca || x.doc.marca.id !== m) return respon(res, 400, { error: 'L’esborrany no és d’aquesta marca.' });
    const errors = N.valida(x.comu, x.doc);
    if (errors.length) return respon(res, 400, { error: 'No s’ha desat: les dades no tenen el format esperat.', errors });
    escriu(fComu, json(x.comu));
    escriu(fDoc(m), json(x.doc));
    return respon(res, 200, { desat: new Date().toISOString() });
  }

  // Fotografies i vídeos: arriben ja reduïts i sense metadades (el navegador els torna a codificar)
  if (req.method === 'POST' && ruta === 'fitxer') {
    const ext = String(url.searchParams.get('ext') || '').toLowerCase();
    if (!['webp', 'jpg', 'mp4', 'mov'].includes(ext)) return respon(res, 400, { error: 'Format no admès.' });
    const dades = await cos(req, 400e6);
    const src = `recursos/media/${m}/${crypto.randomBytes(5).toString('hex')}.${ext}`;
    escriu(path.join(ARREL, src), dades);
    return respon(res, 200, { src, mida: dades.length });
  }

  // Vídeos: es tornen a codificar (H.264, 1.280 px) sense metadades —ni localització— i se'n treu la imatge de portada.
  // Sense ffmpeg es desen tal com arriben i l'editor avisa que no s'han pogut netejar.
  if (req.method === 'POST' && ruta === 'video') {
    const ext = String(url.searchParams.get('ext') || '').toLowerCase();
    if (!['mp4', 'mov'].includes(ext)) return respon(res, 400, { error: 'Format no admès.' });
    const entrada = temporal(`.${ext}`);
    const id = crypto.randomBytes(5).toString('hex');
    const dir = path.join(ARREL, 'recursos', 'media', m);
    fs.mkdirSync(dir, { recursive: true });
    try {
      fs.writeFileSync(entrada, await cos(req, 800e6));
      if (EINES.ffmpeg) {
        const src = `recursos/media/${m}/${id}.mp4`;
        const poster = `recursos/media/${m}/${id}-portada.jpg`;
        try {
          await executa('ffmpeg', ['-y', '-i', entrada, '-map', '0:v:0', '-map', '0:a:0?', '-vf', "scale='min(1280,iw)':-2", '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-map_metadata', '-1', '-map_chapters', '-1', '-movflags', '+faststart', path.join(ARREL, src)], 900000);
          for (const t of ['0.5', '0']) {
            if (fs.existsSync(path.join(ARREL, poster))) break;
            await executa('ffmpeg', ['-y', '-ss', t, '-i', path.join(ARREL, src), '-frames:v', '1', '-q:v', '3', path.join(ARREL, poster)]).catch(() => {});
          }
          return respon(res, 200, { src, poster: fs.existsSync(path.join(ARREL, poster)) ? poster : '', net: true, mida: fs.statSync(path.join(ARREL, src)).size });
        } catch {
          fs.rmSync(path.join(ARREL, src), { force: true });
        }
      }
      const src = `recursos/media/${m}/${id}.${ext}`;
      fs.copyFileSync(entrada, path.join(ARREL, src));
      return respon(res, 200, { src, poster: '', net: false, mida: fs.statSync(path.join(ARREL, src)).size });
    } finally {
      fs.rmSync(entrada, { force: true });
    }
  }

  // Ajudes per a formats que el navegador no llegeix: HEIC → JPEG (sips) i fotograma d'un vídeo (ffmpeg)
  if (req.method === 'POST' && (ruta === 'converteix' || ruta === 'fotograma')) {
    const heic = ruta === 'converteix';
    if (heic ? !EINES.sips : !EINES.ffmpeg) return respon(res, 501, { error: 'Aquest ordinador no té l’eina per convertir el fitxer.' });
    let entrada = temporal(heic ? '.heic' : '.mp4');
    const sortida = temporal('.jpg');
    const src = url.searchParams.get('src');
    try {
      if (!heic && src) {
        entrada = path.join(ARREL, src);
        if (!entrada.startsWith(path.join(ARREL, 'recursos', 'media') + path.sep) || !fs.existsSync(entrada)) return respon(res, 404, { error: 'No trobo el vídeo.' });
      } else fs.writeFileSync(entrada, await cos(req, 400e6));
      if (heic) await executa('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '92', entrada, '--out', sortida]);
      else await executa('ffmpeg', ['-y', '-ss', '0.5', '-i', entrada, '-frames:v', '1', '-q:v', '3', sortida]);
      const dades = fs.readFileSync(sortida);
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': dades.length, 'Cache-Control': 'no-store' });
      return res.end(dades);
    } catch {
      return respon(res, 422, { error: 'No s’ha pogut convertir el fitxer.' });
    } finally {
      if (!src || heic) fs.rmSync(entrada, { force: true });
      fs.rmSync(sortida, { force: true });
    }
  }

  if (req.method === 'POST' && ruta === 'publica') {
    const r = publica(m);
    return respon(res, r.estat, r.estat === 200 ? { ...r.cos, publicat: publicat(m), versions: versions(m) } : r.cos);
  }

  if (req.method === 'POST' && ruta === 'recupera') {
    const id = url.searchParams.get('versio') || '';
    if (!/^[0-9T-]{19}$/.test(id) || !fs.existsSync(fVersio(m, id))) return respon(res, 404, { error: 'No trobo aquesta versió.' });
    const r = activa(m, id);
    let esborrany = null;
    if (url.searchParams.get('esborrany') === '1') { // també torna l'esborrany a aquella versió
      const v = llegeix(fVersio(m, id));
      escriu(fComu, json(v.font.comu));
      escriu(fDoc(m), json(v.font.doc));
      esborrany = v.font;
    }
    return respon(res, 200, { ...r, esborrany, publicat: publicat(m), versions: versions(m) });
  }

  // Pujar al núvol: executa l'ordre de dades/config.json dins de la carpeta de sortida. Desactivat si no n'hi ha.
  if (req.method === 'POST' && ruta === 'puja') {
    const ordre = (config().desplegament || {}).ordre;
    if (!ordre) return respon(res, 400, { error: 'Encara no hi ha cap ordre de desplegament configurada.' });
    if (!fs.existsSync(path.join(SORTIDA, m))) return respon(res, 400, { error: 'Encara no s’ha publicat cap versió.' });
    return exec(ordre, { cwd: path.join(SORTIDA, m), timeout: 180000, env: { ...process.env, MARCA: m } }, (e, so, se) => {
      respon(res, e ? 500 : 200, { ok: !e, sortida: `${so}${se}`.trim().split('\n').slice(-12).join('\n'), error: e ? 'L’ordre de desplegament ha fallat.' : undefined });
    });
  }
  return respon(res, 404, { error: 'No existeix.' });
}

const servidor = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (url.pathname === '/') { res.writeHead(302, { Location: '/editor/' }); return res.end(); }
    return estatic(req, res, url.pathname);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) respon(res, 500, { error: e.message || 'Error intern.' });
    else res.end();
  }
});
servidor.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `El port ${PORT} ja està ocupat: potser l’editor ja és obert a http://localhost:${PORT}/editor/` : e.message);
  process.exit(1);
});

// Línia d'ordres: publicar sense obrir l'editor (per a proves i primera posada en marxa)
if (process.argv.includes('--publica')) {
  const m = arg('--publica', config().marcaPrincipal);
  const r = publica(m);
  console.log(r.estat === 200 ? `Publicat (${r.cos.versio}):\n- ${r.cos.resum.join('\n- ')}` : `${r.cos.error}\n${(r.cos.bloqueja || []).join('\n')}`);
  process.exit(r.estat === 200 ? 0 : 1);
}

servidor.listen(PORT, '127.0.0.1', () => {
  const adreca = `http://localhost:${PORT}/editor/`;
  console.log(`Editor obert a ${adreca}\nPer tancar-lo, tanca aquesta finestra o prem Control+C.`);
  if (process.argv.includes('--obre')) exec(`open "${adreca}"`);
});
