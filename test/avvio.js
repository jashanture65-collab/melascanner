import { eseguiProve } from './archivio.test.js';

const risultati = await eseguiProve();
window.risultatiProve = risultati;
const falliti = risultati.filter((r) => !r.ok).length;
document.getElementById('esito').textContent = falliti
  ? `${falliti} prove fallite su ${risultati.length}`
  : `Tutte le ${risultati.length} prove sono riuscite`;
for (const r of risultati) {
  const li = document.createElement('li');
  li.textContent = `${r.ok ? 'OK' : 'ERRORE'}: ${r.nome}${r.errore ? ` (${r.errore})` : ''}`;
  document.getElementById('elenco').append(li);
}
