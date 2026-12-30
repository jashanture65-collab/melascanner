// Archivio di Melascanner: tutto resta sul telefono, in IndexedDB.
//
// Regole fisse:
//  - l'immagine originale di una pagina non si modifica mai;
//  - un aggiornamento dell'app non cancella mai i dati;
//  - per cambiare la struttura si AGGIUNGE una migrazione in fondo all'elenco.

export const NOME_DB = 'melascanner';

export const IMPOSTAZIONI_PREDEFINITE = Object.freeze({
  formatoPdf: 'a4',
  filtro: 'magic',
  qualita: 'media',
});

// La migrazione in posizione 0 porta il database alla versione 1, e così via.
export const MIGRAZIONI = [
  (db) => {
    const documenti = db.createObjectStore('documenti', { keyPath: 'id' });
    documenti.createIndex('modificatoIl', 'modificatoIl');
    const pagine = db.createObjectStore('pagine', { keyPath: 'id' });
    pagine.createIndex('documentoId', 'documentoId');
    db.createObjectStore('firme', { keyPath: 'id' });
    db.createObjectStore('impostazioni', { keyPath: 'chiave' });
  },
];

const richiesta = (r) =>
  new Promise((ok, no) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });

const nuovoId = () =>
  crypto.randomUUID?.() ??
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const adesso = () => new Date().toISOString();

function campiAmmessi(modifiche, ammessi) {
  return Object.fromEntries(
    Object.entries(modifiche).filter(([k]) => ammessi.includes(k)),
  );
}

export function apriDatabase(nome = NOME_DB, migrazioni = MIGRAZIONI) {
  return new Promise((ok, no) => {
    const r = indexedDB.open(nome, migrazioni.length);
    r.onupgradeneeded = (e) => {
      for (let v = e.oldVersion; v < migrazioni.length; v++) {
        migrazioni[v](r.result, r.transaction);
      }
    };
    r.onsuccess = () => {
      const db = r.result;
      // Se un'altra scheda aggiorna il database, ci facciamo da parte.
      db.onversionchange = () => db.close();
      ok(db);
    };
    r.onerror = () => no(r.error);
    r.onblocked = () => no(new Error('Chiudi le altre finestre di Melascanner e riprova.'));
  });
}

export async function apriArchivio(nome = NOME_DB) {
  const db = await apriDatabase(nome);

  // Esegue un'operazione in un'unica transazione: o riesce tutta o niente.
  async function transazione(negozi, modo, lavoro) {
    const tx = db.transaction(negozi, modo);
    const fine = new Promise((ok, no) => {
      tx.oncomplete = () => ok();
      // Alcuni browser segnalano solo 'error' senza 'abort': ascoltiamo entrambi.
      tx.onabort = tx.onerror = () => no(tx.error ?? new Error('Salvataggio non riuscito'));
    });
    fine.catch(() => {});
    let risultato;
    try {
      risultato = await lavoro(...negozi.map((n) => tx.objectStore(n)));
    } catch (errore) {
      try { tx.abort(); } catch { /* già chiusa */ }
      throw errore;
    }
    await fine;
    return risultato;
  }

  const leggi = (negozio, id) =>
    transazione([negozio], 'readonly', (s) => richiesta(s.get(id)));

  async function esistente(store, id) {
    const voce = await richiesta(store.get(id));
    if (!voce) throw new Error(`Elemento non trovato: ${id}`);
    return voce;
  }

  async function toccaDocumento(store, id, cambia = () => {}) {
    const doc = await esistente(store, id);
    cambia(doc);
    doc.modificatoIl = adesso();
    store.put(doc);
    return doc;
  }

  return {
    chiudi: () => db.close(),

    // ---- Documenti ----
    async creaDocumento({ titolo = 'Senza titolo', tag = [] } = {}) {
      const ora = adesso();
      const doc = {
        id: nuovoId(), titolo, tag: [...tag], ordinePagine: [],
        creatoIl: ora, modificatoIl: ora, eliminatoIl: null,
      };
      await transazione(['documenti'], 'readwrite', (s) => richiesta(s.add(doc)));
      return doc;
    },

    leggiDocumento: (id) => leggi('documenti', id),

    // cestino: false = documenti normali, true = solo quelli nel cestino.
    async elencaDocumenti({ cestino = false, cerca = '' } = {}) {
      const tutti = await transazione(['documenti'], 'readonly', (s) => richiesta(s.getAll()));
      const testo = cerca.trim().toLocaleLowerCase('it');
      return tutti
        .filter((d) => Boolean(d.eliminatoIl) === cestino)
        .filter((d) => !testo ||
          [d.titolo, ...d.tag].some((t) => t.toLocaleLowerCase('it').includes(testo)))
        .sort((a, b) => b.modificatoIl.localeCompare(a.modificatoIl));
    },

    aggiornaDocumento(id, modifiche) {
      return transazione(['documenti'], 'readwrite', (s) =>
        toccaDocumento(s, id, (d) => Object.assign(d, campiAmmessi(modifiche, ['titolo', 'tag']))));
    },

    cestina(id) {
      return transazione(['documenti'], 'readwrite', (s) =>
        toccaDocumento(s, id, (d) => { d.eliminatoIl = adesso(); }));
    },

    ripristina(id) {
      return transazione(['documenti'], 'readwrite', (s) =>
        toccaDocumento(s, id, (d) => { d.eliminatoIl = null; }));
    },

    // Cancellazione vera: ammessa solo per documenti già nel cestino.
    eliminaDefinitivamente(id) {
      return transazione(['documenti', 'pagine'], 'readwrite', async (documenti, pagine) => {
        const doc = await esistente(documenti, id);
        if (!doc.eliminatoIl) throw new Error('Il documento non è nel cestino');
        const chiavi = await richiesta(pagine.index('documentoId').getAllKeys(id));
        chiavi.forEach((k) => pagine.delete(k));
        documenti.delete(id);
      });
    },

    // ---- Pagine ----
    aggiungiPagina(documentoId, dati) {
      if (!dati?.originale) throw new Error('Manca l’immagine originale');
      return transazione(['documenti', 'pagine'], 'readwrite', async (documenti, pagine) => {
        const pagina = {
          id: nuovoId(),
          documentoId,
          originale: dati.originale,
          angoli: dati.angoli ?? null,
          filtro: dati.filtro ?? IMPOSTAZIONI_PREDEFINITE.filtro,
          regolazioni: dati.regolazioni ?? {},
          rotazione: dati.rotazione ?? 0,
          annotazioni: dati.annotazioni ?? [],
          testo: dati.testo ?? '',
          miniatura: dati.miniatura ?? null,
        };
        await toccaDocumento(documenti, documentoId, (d) => d.ordinePagine.push(pagina.id));
        pagine.add(pagina);
        return pagina;
      });
    },

    leggiPagina: (id) => leggi('pagine', id),

    // Restituisce le pagine nell'ordine scelto per il documento.
    leggiPagine(documentoId) {
      return transazione(['documenti', 'pagine'], 'readonly', async (documenti, pagine) => {
        const doc = await esistente(documenti, documentoId);
        const tutte = await richiesta(pagine.index('documentoId').getAll(documentoId));
        const perId = new Map(tutte.map((p) => [p.id, p]));
        return doc.ordinePagine.map((id) => perId.get(id)).filter(Boolean);
      });
    },

    // L'originale non è fra i campi modificabili, di proposito.
    aggiornaPagina(id, modifiche) {
      return transazione(['documenti', 'pagine'], 'readwrite', async (documenti, pagine) => {
        const pagina = await esistente(pagine, id);
        Object.assign(pagina, campiAmmessi(modifiche,
          ['angoli', 'filtro', 'regolazioni', 'rotazione', 'annotazioni', 'testo', 'miniatura']));
        await toccaDocumento(documenti, pagina.documentoId);
        pagine.put(pagina);
        return pagina;
      });
    },

    eliminaPagina(id) {
      return transazione(['documenti', 'pagine'], 'readwrite', async (documenti, pagine) => {
        const pagina = await esistente(pagine, id);
        await toccaDocumento(documenti, pagina.documentoId, (d) => {
          d.ordinePagine = d.ordinePagine.filter((x) => x !== id);
        });
        pagine.delete(id);
      });
    },

    riordinaPagine(documentoId, nuovoOrdine) {
      return transazione(['documenti'], 'readwrite', (s) =>
        toccaDocumento(s, documentoId, (d) => {
          const stesse = nuovoOrdine.length === d.ordinePagine.length &&
            new Set(nuovoOrdine).size === nuovoOrdine.length &&
            nuovoOrdine.every((id) => d.ordinePagine.includes(id));
          if (!stesse) throw new Error('Il nuovo ordine deve contenere le stesse pagine');
          d.ordinePagine = [...nuovoOrdine];
        }));
    },

    // ---- Firme ----
    async salvaFirma(dati) {
      const firma = { creataIl: adesso(), ...dati, id: dati.id ?? nuovoId() };
      await transazione(['firme'], 'readwrite', (s) => richiesta(s.put(firma)));
      return firma;
    },
    elencaFirme: () => transazione(['firme'], 'readonly', (s) => richiesta(s.getAll())),
    eliminaFirma: (id) => transazione(['firme'], 'readwrite', (s) => richiesta(s.delete(id))),

    // ---- Impostazioni ----
    async leggiImpostazioni() {
      const voci = await transazione(['impostazioni'], 'readonly', (s) => richiesta(s.getAll()));
      return {
        ...IMPOSTAZIONI_PREDEFINITE,
        ...Object.fromEntries(voci.map((v) => [v.chiave, v.valore])),
      };
    },
    salvaImpostazione: (chiave, valore) =>
      transazione(['impostazioni'], 'readwrite', (s) => richiesta(s.put({ chiave, valore }))),
  };
}
