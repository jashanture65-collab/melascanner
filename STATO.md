# Stato di Melascanner

Versione 0.1.0 (2026-12-30): la base.

## Fatto
- Schermata "Scansioni" (ricerca, elenco, micio a elenco vuoto, pulsante Scansiona "In arrivo").
- Impostazioni: formato PDF, filtro, qualità, versione, spazio occupato, spazio persistente.
- Archivio IndexedDB v1 (`js/archivio.js`) con cestino e migrazioni.
- Manifest, service worker, avviso "Nuova versione: aggiorna", icone, logo SVG.
- Pagina di aiuto per installare su iPhone e Android.
- Prove automatiche: `npm install`, `npx playwright install chromium webkit`, `npm test`.

## Da fare
- Unire la pull request e attivare GitHub Pages (main, /root): https://jashanture65-collab.github.io/melascanner/
- Prove sui telefoni veri.
- Fotocamera e ritaglio, filtri, PDF e condivisione, cestino a schermo, tag, firme, OCR.

## Problemi noti e note
- Nulla è stato provato su un iPhone o un Android veri.
- WebKit di Playwright non salva immagini in modalità temporanea (le prove usano un profilo su disco);
  in navigazione privata sui telefoni l'archivio potrebbe non funzionare.
- Con OpenCV/OCR (WebAssembly) la CSP andrà estesa con 'wasm-unsafe-eval'.
- Nelle schede del browser "Archivio protetto" può risultare "Non garantito".
- Gli avvisi di stile bloccato nelle prove WebKit vengono dallo scatto delle foto, non dall'app.
