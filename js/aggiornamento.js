// Registra il service worker e propone gli aggiornamenti.
// La pagina si ricarica solo se l'utente tocca il pulsante.
export function avviaAggiornamenti() {
  if (!('serviceWorker' in navigator)) return;
  const riquadro = document.getElementById('aggiornamento');
  const bottone = document.getElementById('aggiorna');
  let inAttesa = null;
  let richiesto = false;

  const proponi = (worker) => {
    inAttesa = worker;
    if (riquadro) riquadro.hidden = false;
  };

  bottone?.addEventListener('click', () => {
    richiesto = true;
    inAttesa?.postMessage('AGGIORNA');
  });

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (richiesto) location.reload();
  });

  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
    // "controller" esiste solo se non è la prima installazione.
    const controlla = () => {
      if (reg.waiting && navigator.serviceWorker.controller) proponi(reg.waiting);
    };
    controlla();
    reg.addEventListener('updatefound', () => {
      reg.installing?.addEventListener('statechange', controlla);
    });
    // Un'app installata può restare aperta per giorni: ricontrolla al ritorno.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
    });
  }).catch((errore) => console.error('Service worker non registrato', errore));
}
