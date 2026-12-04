// Importa les dades de mostra de 07_plataforma al model de la 09 (dades/comu.json i
// dades/marques/<marca>/esborrany.json). Només cal per començar o per refer la mostra.
// Ús: node eines/importa-mostra.mjs [--fins q05] [--sortida carpeta] [--sobreescriu]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const arrel = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const fins = arg('--fins', 'q05');
const sortida = arg('--sortida', join(arrel, 'dades'));
const font = join(arrel, '..', '07_plataforma', 'public', 'dades');
const T = '2026-27';
const marca = 'nescafe';
const llegeix = (...p) => JSON.parse(readFileSync(join(...p), 'utf8'));
const desti = join(sortida, 'marques', marca, 'esborrany.json');
if (existsSync(desti) && !process.argv.includes('--sobreescriu')) {
  console.error(`Ja hi ha un esborrany a ${desti}. Afegeix --sobreescriu si el vols substituir per la mostra.`);
  process.exit(1);
}

const identitat = llegeix(font, 'patrocinadors', `${marca}.json`);
const cataleg = llegeix(font, 'estacions.json');
const temporada = llegeix(font, 'temporades', T, 'estacions.json');
const patrocini = llegeix(font, 'temporades', T, 'patrocinadors', `${marca}.json`);
const quinzenes = llegeix(font, 'temporades', T, 'edicions', marca, 'index.json').edicions.filter((e) => e.tipus === 'quinzena');
const veu = llegeix(arrel, 'eines', 'mostra-veu.json');
const M = quinzenes.findIndex((q) => q.id === fins);
const tall = quinzenes[M].fi;
const dins = new Set(quinzenes.slice(0, M + 1).map((q) => q.id));

const ETIQUETA = { 'la-molina': 'esquerra', vallter: 'dalt', 'vall-de-nuria': 'baix' };
const comu = {
  versio: 1,
  mostra: true,
  temporada: { nom: '2026–27', inici: temporada.inici, fi: temporada.fi, font: temporada.font.nom },
  quinzenes: quinzenes.map((q) => ({ id: q.id, inici: q.inici, fi: q.fi, publicada: q.publicada })),
  mapa: { src: 'recursos/terreny/contorns-pirineu.svg', oest: 0.75, est: 2.35, sud: 42.12, nord: 42.62 },
  ordre: cataleg.ordre,
  estacions: Object.fromEntries(cataleg.ordre.map((k) => {
    const e = cataleg.estacions[k];
    const periodes = {};
    temporada.estacions[k].periodes.forEach((p, i) => {
      if (dins.has(quinzenes[i].id)) periodes[quinzenes[i].id] = { visites: p.visites, diesOberts: p.diesOberts, km: p.kmAlTall, pistes: p.pistesAlTall };
    });
    return [k, { nom: e.nom, comarca: e.comarca, lat: e.lat, lon: e.lon, cota: e.cota, domini: e.domini, corbes: `recursos/terreny/${k}.svg`, ...(ETIQUETA[k] ? { etiqueta: ETIQUETA[k] } : {}), periodes }];
  })),
};

const PRINCIPAL = { jornada: 'mostres', contingut: 'impressions', newsletter: 'obertures', sorteig: 'participacions', convidats: 'convidats' };
const reals = /\/(boi-[a-z-]+\.(webp|mp4))$/; // les úniques fotografies reals de la mostra
const accions = patrocini.activitat.filter((a) => PRINCIPAL[a.tipus] && a.data <= tall).map((a) => ({
  id: a.id, tipus: a.tipus,
  titol: a.titol.replace(/ · [^·]+$/, ''),
  text: a.text || '',
  data: a.data, fins: a.fins || '',
  estacions: a.estacions, totes: !a.estacions.length, lloc: a.lloc || '',
  valor: a.metriques[PRINCIPAL[a.tipus]] ?? null,
  mitjans: (a.estacions.includes('boi-taull') && a.tipus === 'jornada' ? a.mitjans : []).filter((m) => reals.test(m.src)).map((m) => ({
    tipus: m.tipus, src: 'recursos/media/' + m.src.match(reals)[1],
    ...(m.poster ? { poster: 'recursos/media/' + m.poster.match(reals)[1] } : {}),
    alt: m.alt, peu: '', amplada: m.amplada, alcada: m.alcada, publica: true,
  })),
})).sort((a, b) => a.data.localeCompare(b.data));

const fotos = (id) => veu.fotosSuports.filter((f) => f.suport === id).map((f) => ({ tipus: 'imatge', src: f.src, alt: f.alt, peu: f.peu, amplada: f.amplada, alcada: f.alcada, data: f.data, publica: true }));
const doc = {
  versio: 1,
  marca: {
    id: marca, nom: identitat.nom,
    logo: { sobreFosc: 'recursos/marques/nescafe.png', sobreClar: 'recursos/marques/nescafe-fosc.png', amplada: 202, alcada: 60 },
    colors: { fosc: '#ff2b29', foscText: '#ff5a55', clar: '#e30f18', clarText: '#c8102e' },
    contacte: identitat.contacte,
    estacions: patrocini.estacions,
  },
  quinzena: fins,
  quinzenes: Object.fromEntries(quinzenes.filter((q) => dins.has(q.id)).map((q) => [q.id, {
    ...veu.quinzenes[q.id],
    ...(q.id === 'q05' ? { portada: { accio: 'activacio-064', src: 'recursos/media/boi-ambient.webp', x: 0, y: 50 } } : {}),
  }])),
  tipus: [
    { id: 'jornada', nom: 'A peu de pista', etiqueta: 'Mostres servides', unitat: 'mostres' },
    { id: 'contingut', nom: 'Instagram', etiqueta: 'Impressions', unitat: 'impressions' },
    { id: 'newsletter', nom: 'Newsletter', etiqueta: 'Obertures', unitat: 'obertures' },
    { id: 'sorteig', nom: 'Sorteig', etiqueta: 'Participacions', unitat: 'participacions' },
    { id: 'convidats', nom: 'Convidats', etiqueta: 'Convidats', unitat: 'convidats' },
  ],
  pautes: [
    { tipus: 'jornada', nom: 'A peu de pista', xifra: 'mostres servides', compta: 'dies', un: 'jornada d’activació', molts: 'jornades d’activació', comuna: false },
    { tipus: 'contingut', nom: 'Instagram', xifra: 'impressions', compta: 'accions', un: 'publicació als canals de les estacions', molts: 'publicacions als canals de les estacions', comuna: false },
    { tipus: 'newsletter', nom: 'Newsletter', xifra: 'obertures', compta: 'accions', un: 'enviament al Club Pirineu 365', molts: 'enviaments al Club Pirineu 365', comuna: true },
    { tipus: 'sorteig', nom: 'Sortejos', xifra: 'participacions', compta: 'accions', un: 'sorteig a Pirineu 365', molts: 'sortejos a Pirineu 365', comuna: true },
    { tipus: 'convidats', nom: 'Convidats', xifra: 'convidats de la marca', compta: 'accions', un: 'trobada', molts: 'trobades', comuna: false },
  ],
  fets: [
    { tipus: 'jornada', text: 'mostres servides a peu de pista' },
    { tipus: 'contingut', text: 'impressions a Instagram' },
    { tipus: 'sorteig', text: 'participacions al sorteig' },
    { tipus: 'convidats', text: 'convidats de la marca' },
    { tipus: 'newsletter', text: 'obertures de la newsletter' },
  ],
  formats: [
    { nom: 'Pancarta', plural: 'pancartes' }, { nom: 'Banderola', plural: 'banderoles' },
    { nom: 'Pilona', plural: 'pilones' }, { nom: 'Respatller de telecadira', plural: 'respatllers de telecadira' },
  ],
  llocs: patrocini.llocs.map((l) => ({ id: l.id, nom: l.nom })),
  accions,
  suports: patrocini.suports.filter((s) => s.inici <= tall).map((s) => ({ id: s.id, estacio: s.estacio, format: s.format, ubicacio: s.ubicacio, quantitat: s.quantitat, inici: s.inici, fi: s.fi || '', mitjans: fotos(s.id).filter((f) => f.data <= tall) })),
  punts: patrocini.activitat.filter((a) => a.tipus === 'botiga' && a.data <= tall).map((a) => ({ id: a.id, estacio: a.estacions[0], nom: a.titol, inici: a.data, fi: a.fins && a.fins < temporada.fi ? a.fins : '' })),
  textos: {},
};

mkdirSync(dirname(desti), { recursive: true });
writeFileSync(join(sortida, 'comu.json'), JSON.stringify(comu, null, 1) + '\n');
writeFileSync(desti, JSON.stringify(doc, null, 1) + '\n');
console.log(`Mostra importada fins a ${fins}: ${accions.length} accions, ${doc.suports.length} suports, ${doc.punts.length} punts de venda → ${sortida}`);
