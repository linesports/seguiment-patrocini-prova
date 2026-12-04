# 09 · Seguiment de temporada de Nescafé

La web que veu el client (`index.html`) i l’eina amb què el PM la manté, la revisa i la publica cada quinzena. Tot funciona en local i només cal tenir Node instal·lat.

## Obrir l’editor

Doble clic a **`Obre l’editor.command`** (o `node eines/servidor.mjs --obre`). S’obre a `http://localhost:5291/editor/`. Per tancar-lo, tanca la finestra del terminal.

## Com funciona

- **Esborrany.** Tot el que s’escriu a l’editor es desa sol a `dades/` (`comu.json`: temporada, calendari i dades d’FGC, compartides per totes les marques; `marques/<marca>/esborrany.json`: accions, suports, punts de venda i textos). El client no en veu res.
- **Publicar.** El botó «Publica» revisa les dades, en retalla el que encara no toca (res posterior a la quinzena publicada) i escriu `js/dades.js`, una còpia amb data a `dades/marques/<marca>/versions/` i la carpeta `sortida/<marca>/`, que és la web sencera a punt per pujar a un servidor.
- **Tornar enrere.** A «Publicar» hi ha la llista de versions; qualsevol es pot tornar a posar com a web publicada.

Els totals no s’escriuen: surten de les accions, els suports i les dades d’estació. El codi que els calcula (`js/nucli.js` i `js/model.js`) és el mateix per a la web, l’editor i el servidor.

## Pujar la web al núvol

No hi ha res configurat. Quan hi hagi servidor, escriu l’ordre a `dades/config.json`:

```json
{ "marcaPrincipal": "nescafe", "desplegament": { "ordre": "rsync -az --delete ./ usuari@servidor:/ruta/" } }
```

L’ordre s’executa dins de `sortida/<marca>/` i fa aparèixer el botó «Puja-la al núvol» després de publicar. Sense ordre, la carpeta `sortida/<marca>/` es pot pujar a mà.

## Notes

- Les dades actuals són **de mostra** (surten de `07_plataforma`; `node eines/importa-mostra.mjs --sobreescriu` les refà). L’avís de mostra es treu a «Textos › La marca».
- Les fotografies es redueixen a 2.000 px i perden la ubicació en pujar-les. Els vídeos es converteixen a MP4 amb caràtula si l’ordinador té `ffmpeg`; si no, es desen tal com arriben.
- Una altra marca és una altra carpeta a `dades/marques/`. Afegir una estació que no sigui al catàleg demana preparar-ne el relleu del mapa (feina tècnica).
- `js/dades.js`, `sortida/` i `dades/marques/*/versions/` els escriu l’eina: no s’editen a mà.
- **Demostració en remot.** Si la carpeta se serveix des d’un allotjament estàtic (GitHub Pages), l’editor s’obre en mode de demostració (`editor/js/demo.js`): els canvis es desen només al navegador de qui el prova, publicar no toca la web pública i no s’hi poden pujar fitxers.
