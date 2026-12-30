// Prove automatiche dell'archivio. Girano dentro il browser, con dati finti.
import { apriArchivio, apriDatabase, MIGRAZIONI } from '../js/archivio.js';

const prove = [];
const prova = (nome, fn) => prove.push({ nome, fn });

function verifica(condizione, messaggio = 'verifica fallita') {
  if (!condizione) throw new Error(messaggio);
}
const uguali = (a, b) =>
  verifica(JSON.stringify(a) === JSON.stringify(b), `atteso ${JSON.stringify(b)}, avuto ${JSON.stringify(a)}`);

async function rifiuta(fn) {
  try { await fn(); } catch { return; }
  throw new Error('doveva dare errore');
}

const attesa = () => new Promise((ok) => setTimeout(ok, 5));
const immagineFinta = (testo) => new Blob([testo], { type: 'image/jpeg' });
const cancellaDb = (nome) => new Promise((ok, no) => {
  const r = indexedDB.deleteDatabase(nome);
  r.onsuccess = ok;
  r.onerror = () => no(r.error);
});

prova('crea e rilegge un documento', async (a) => {
  const d = await a.creaDocumento({ titolo: 'Bolletta finta', tag: ['casa'] });
  const letto = await a.leggiDocumento(d.id);
  uguali(letto.titolo, 'Bolletta finta');
  uguali(letto.tag, ['casa']);
  uguali(letto.eliminatoIl, null);
  verifica(letto.creatoIl && letto.modificatoIl);
});

prova('cerca per titolo o tag e ordina per modifica', async (a) => {
  const uno = await a.creaDocumento({ titolo: 'Ricevuta', tag: ['auto'] });
  await attesa();
  await a.creaDocumento({ titolo: 'Referto' });
  uguali((await a.elencaDocumenti()).map((d) => d.titolo), ['Referto', 'Ricevuta']);
  uguali((await a.elencaDocumenti({ cerca: 'AUTO' })).map((d) => d.id), [uno.id]);
  await attesa();
  await a.aggiornaDocumento(uno.id, { titolo: 'Ricevuta nuova' });
  uguali((await a.elencaDocumenti())[0].id, uno.id);
});

prova('pagine: ordine, riordino, eliminazione', async (a) => {
  const d = await a.creaDocumento();
  const p1 = await a.aggiungiPagina(d.id, { originale: immagineFinta('uno') });
  const p2 = await a.aggiungiPagina(d.id, { originale: immagineFinta('due') });
  uguali((await a.leggiPagine(d.id)).map((p) => p.id), [p1.id, p2.id]);
  await a.riordinaPagine(d.id, [p2.id, p1.id]);
  uguali((await a.leggiPagine(d.id)).map((p) => p.id), [p2.id, p1.id]);
  await rifiuta(() => a.riordinaPagine(d.id, [p2.id]));
  await rifiuta(() => a.riordinaPagine(d.id, [p2.id, p2.id]));
  await a.eliminaPagina(p2.id);
  uguali((await a.leggiPagine(d.id)).map((p) => p.id), [p1.id]);
});

prova('le modifiche non toccano l’originale', async (a) => {
  const d = await a.creaDocumento();
  const p = await a.aggiungiPagina(d.id, { originale: immagineFinta('originale') });
  await a.aggiornaPagina(p.id, {
    originale: immagineFinta('sostituito'),
    rotazione: 90,
    filtro: 'grigio',
    angoli: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }],
  });
  const letta = await a.leggiPagina(p.id);
  uguali(await letta.originale.text(), 'originale');
  uguali(letta.rotazione, 90);
  uguali(letta.filtro, 'grigio');
  uguali(letta.angoli.length, 4);
});

prova('non si aggiunge una pagina senza documento', async (a) => {
  await rifiuta(() => a.aggiungiPagina('inesistente', { originale: immagineFinta('x') }));
});

prova('cestino, ripristino ed eliminazione definitiva', async (a) => {
  const d = await a.creaDocumento({ titolo: 'Da buttare' });
  const p = await a.aggiungiPagina(d.id, { originale: immagineFinta('x') });
  await rifiuta(() => a.eliminaDefinitivamente(d.id));
  await a.cestina(d.id);
  uguali((await a.elencaDocumenti()).length, 0);
  uguali((await a.elencaDocumenti({ cestino: true })).length, 1);
  await a.ripristina(d.id);
  uguali((await a.elencaDocumenti()).length, 1);
  await a.cestina(d.id);
  await a.eliminaDefinitivamente(d.id);
  uguali(await a.leggiDocumento(d.id), undefined);
  uguali(await a.leggiPagina(p.id), undefined);
});

prova('firme', async (a) => {
  const f = await a.salvaFirma({ immagine: immagineFinta('firma finta') });
  uguali((await a.elencaFirme()).length, 1);
  await a.eliminaFirma(f.id);
  uguali((await a.elencaFirme()).length, 0);
});

prova('impostazioni: valori predefiniti e salvataggio', async (a) => {
  uguali(await a.leggiImpostazioni(), { formatoPdf: 'a4', filtro: 'magic', qualita: 'media' });
  await a.salvaImpostazione('qualita', 'alta');
  uguali((await a.leggiImpostazioni()).qualita, 'alta');
});

prova('i dati restano dopo chiusura e riapertura', async (a, nome) => {
  const d = await a.creaDocumento({ titolo: 'Resta' });
  a.chiudi();
  const b = await apriArchivio(nome);
  uguali((await b.leggiDocumento(d.id)).titolo, 'Resta');
  b.chiudi();
});

prova('una migrazione futura conserva i dati', async (a, nome) => {
  const d = await a.creaDocumento({ titolo: 'Prima' });
  a.chiudi();
  const nuove = [...MIGRAZIONI, (db) => db.createObjectStore('novita')];
  const db = await apriDatabase(nome, nuove);
  uguali(db.version, MIGRAZIONI.length + 1);
  const letto = await new Promise((ok, no) => {
    const r = db.transaction('documenti').objectStore('documenti').get(d.id);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  uguali(letto.titolo, 'Prima');
  db.close();
});

export async function eseguiProve() {
  const risultati = [];
  for (const [i, { nome, fn }] of prove.entries()) {
    const nomeDb = `melascanner-prova-${Date.now()}-${i}`;
    let archivio;
    try {
      archivio = await apriArchivio(nomeDb);
      await fn(archivio, nomeDb);
      risultati.push({ nome, ok: true });
    } catch (e) {
      risultati.push({ nome, ok: false, errore: String(e?.message ?? e) });
    } finally {
      archivio?.chiudi();
      await cancellaDb(nomeDb);
    }
  }
  return risultati;
}
