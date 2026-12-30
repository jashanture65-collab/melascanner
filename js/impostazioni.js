// Schermata Impostazioni: preferenze, versione e spazio sul telefono.
import { mostraAvviso } from './avvisi.js';

export function scriviSpazio(byte) {
  if (byte < 1024 * 1024) return 'Meno di 1 MB';
  const inGiga = byte >= 1024 ** 3;
  const valore = byte / (inGiga ? 1024 ** 3 : 1024 ** 2);
  return `${valore.toLocaleString('it-IT', { maximumFractionDigits: 1 })} ${inGiga ? 'GB' : 'MB'}`;
}

async function aggiornaSpazio() {
  const el = document.getElementById('spazio');
  try {
    const { usage } = await navigator.storage.estimate();
    el.textContent = scriviSpazio(usage);
  } catch {
    el.textContent = 'Non disponibile';
  }
}

// Chiede al browser di non cancellare l'archivio quando manca spazio.
async function chiediProtezione() {
  const el = document.getElementById('persistente');
  const nota = document.getElementById('nota-persistente');
  let protetto = false;
  try {
    protetto = (await navigator.storage.persisted()) || (await navigator.storage.persist());
  } catch { /* il browser non lo supporta */ }
  el.textContent = protetto ? 'Sì' : 'Non garantito';
  nota.textContent = protetto
    ? 'Il telefono non cancellerà l’archivio da solo. I documenti restano solo qui.'
    : 'Se manca spazio il telefono potrebbe cancellare i dati. Installare l’app sulla schermata Home aiuta.';
}

export async function avviaImpostazioni(archivio) {
  document.getElementById('versione').textContent = window.MELASCANNER_VERSIONE;

  const scelte = await archivio.leggiImpostazioni();
  for (const campo of document.querySelectorAll('#vista-impostazioni select')) {
    campo.value = scelte[campo.name];
    campo.addEventListener('change', async () => {
      try {
        await archivio.salvaImpostazione(campo.name, campo.value);
      } catch (errore) {
        console.error(errore);
        mostraAvviso('Scelta non salvata. Riprova.', 4000);
      }
    });
  }

  await chiediProtezione();
  await aggiornaSpazio();
  window.addEventListener('hashchange', aggiornaSpazio);
}
