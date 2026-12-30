# Melascanner: regole per tutte le sessioni

PWA personale per scansionare documenti dal telefono. Chi la richiede non sa programmare: spiega in italiano semplice.

## Prodotto
- Percorso principale: scansione → PDF pulito → invio, in pochi secondi. Ha la precedenza su tutto.
- Uso familiare: ognuno installa l'app dallo stesso link e ha il suo archivio, solo sul suo telefono.
- Niente account, server, sincronizzazione, pubblicità, filigrane, statistiche, PIN, cartelle o gomma magica.
- Deve funzionare su iPhone (Safari, installata sulla Home) e su Android (Chrome). Telefono di riferimento: iPhone 18 Pro.
- Interfaccia in italiano, testi grandi e chiari, pulsanti di almeno 44 px, tema chiaro e scuro automatico.
- Non imitare nome, logo o grafica di CamScanner.

## Tecnica
- HTML, CSS e JavaScript a moduli ES, senza framework e senza build. Un file per area (camera, ritaglio, filtri, pdf, archivio, ecc.).
- GitHub Pages dal ramo `main`, cartella radice. Solo percorsi relativi: l'app sta in una sottocartella.
- Librerie in `vendor/` con versione fissa e licenza annotata. Mai CDN.
- Nessuna richiesta verso altri siti: la Content-Security-Policy lo impedisce.
- Offline con service worker. **A ogni pubblicazione aumenta la versione** in `sw.js` e `js/versione.js` (devono essere uguali). Ogni file nuovo va nell'elenco `FILE_APP` di `sw.js`.
- Aggiornamenti: mostra "Nuova versione: aggiorna", senza ricaricare mentre l'utente lavora.
- File pesanti (OpenCV, OCR): caricati solo quando servono, poi conservati offline nella cache `melascanner-pesanti`.
- Immagini: lavoro pesante in Web Worker, una pagina alla volta, liberando la memoria (Safari su iPhone chiude le app che ne usano troppa).
- `navigator.share` va chiamata direttamente dentro il tocco: prepara il file prima, poi mostra il pulsante attivo.
- Il repository è pubblico: mai documenti, foto o dati reali. Per le prove genera documenti finti.
- Sul dominio github.io lo spazio è condiviso con altri siti dello stesso utente: database e cache iniziano sempre con `melascanner`.

## Dati (IndexedDB, con versione e migrazioni: `js/archivio.js`)
- documenti: id, titolo, date di creazione e modifica, tag, ordine delle pagine, data di eliminazione (cestino).
- pagine: id, documento, immagine originale, 4 angoli, filtro e regolazioni, rotazione, annotazioni, testo riconosciuto, miniatura.
- firme, impostazioni.
- Modifiche non distruttive: l'originale resta e il risultato si ricalcola.
- Mai cancellare o azzerare i dati esistenti durante un aggiornamento. Una migrazione pubblicata non si modifica: se ne aggiunge una nuova.

## Metodo
- A inizio sessione leggi `CLAUDE.md` e `STATO.md`, poi solo i file che servono.
- A fine sessione prova nel browser (`npm test`, Playwright in formato telefono), aggiorna `STATO.md` (fatto, da fare, problemi noti, massimo 40 righe) e apri una pull request verso `main`.
- Chiudi con: cosa è cambiato, cosa provare sul telefono, cosa non hai potuto verificare. Non dire che una cosa funziona su iPhone se non è stata provata lì.
