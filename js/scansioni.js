// Schermata principale: elenco dei documenti e ricerca.
import { mostraAvviso } from './avvisi.js';

export async function avviaScansioni(archivio) {
  const elenco = document.getElementById('elenco');
  const vuoto = document.getElementById('vuoto');
  const nessunRisultato = document.getElementById('nessun-risultato');
  const cerca = document.getElementById('cerca');
  const data = new Intl.DateTimeFormat('it-IT', { dateStyle: 'long' });
  let richiestaCorrente = 0;

  async function disegna() {
    const numero = ++richiestaCorrente;
    const documenti = await archivio.elencaDocumenti({ cerca: cerca.value });
    if (numero !== richiestaCorrente) return; // è arrivata una ricerca più nuova

    elenco.replaceChildren(...documenti.map((doc) => {
      const titolo = document.createElement('strong');
      titolo.textContent = doc.titolo;
      const quando = document.createElement('span');
      quando.textContent = data.format(new Date(doc.modificatoIl));
      const bottone = document.createElement('button');
      bottone.type = 'button';
      bottone.className = 'documento';
      bottone.append(titolo, quando);
      bottone.addEventListener('click', () => mostraAvviso('In arrivo'));
      const li = document.createElement('li');
      li.append(bottone);
      return li;
    }));

    vuoto.hidden = documenti.length > 0 || cerca.value.trim() !== '';
    nessunRisultato.hidden = documenti.length > 0 || cerca.value.trim() === '';
  }

  cerca.addEventListener('input', disegna);
  document.getElementById('scansiona')
    .addEventListener('click', () => mostraAvviso('In arrivo: la fotocamera non c’è ancora.'));
  await disegna();
}
