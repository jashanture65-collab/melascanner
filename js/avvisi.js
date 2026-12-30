// Messaggi brevi in basso.
let timer;

export function mostraAvviso(testo, durata = 2500) {
  const el = document.getElementById('avviso');
  el.textContent = testo;
  el.classList.add('visibile');
  clearTimeout(timer);
  timer = setTimeout(() => {
    el.classList.remove('visibile');
    el.textContent = '';
  }, durata);
}
