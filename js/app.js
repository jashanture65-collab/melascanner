// Avvio dell'app e passaggio fra le schermate.
import { apriArchivio } from './archivio.js';
import { avviaScansioni } from './scansioni.js';
import { avviaImpostazioni } from './impostazioni.js';
import { avviaAggiornamenti } from './aggiornamento.js';
import { mostraAvviso } from './avvisi.js';

const viste = {
  scansioni: document.getElementById('vista-scansioni'),
  impostazioni: document.getElementById('vista-impostazioni'),
};

function mostraVista(spostaFocus) {
  const nome = location.hash === '#impostazioni' ? 'impostazioni' : 'scansioni';
  if (location.hash === '#contenuto') return;
  for (const [chiave, vista] of Object.entries(viste)) vista.hidden = chiave !== nome;
  document.title = nome === 'scansioni' ? 'Melascanner' : 'Impostazioni · Melascanner';
  window.scrollTo(0, 0);
  if (spostaFocus) viste[nome].querySelector('h1').focus({ preventScroll: true });
}

window.addEventListener('hashchange', () => mostraVista(true));
mostraVista(false);
avviaAggiornamenti();

try {
  const archivio = await apriArchivio();
  await avviaScansioni(archivio);
  await avviaImpostazioni(archivio);
} catch (errore) {
  console.error(errore);
  mostraAvviso('Non riesco ad aprire l’archivio. Chiudi l’app e riaprila.', 8000);
}
