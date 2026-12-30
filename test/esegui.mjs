// Tutte le prove automatiche, in Chromium (Android) e WebKit (simile a Safari).
// Uso: npm test
import { chromium, webkit, devices } from 'playwright';
import { readFile, readdir, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { avviaServer } from './server.mjs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFile(new URL(p, radice), 'utf8');
const schermate = fileURLToPath(new URL('schermate/', import.meta.url));
await mkdir(schermate, { recursive: true });

let fallite = 0;
const esito = (ok, nome, dettaglio = '') => {
  if (!ok) fallite++;
  console.log(`${ok ? 'OK    ' : 'ERRORE'} ${nome}${dettaglio ? ` (${dettaglio})` : ''}`);
};

// ---- Controlli sui file ----
const sw = await leggi('sw.js');
const vSw = sw.match(/VERSIONE = '([^']+)'/)?.[1];
const vApp = (await leggi('js/versione.js')).match(/MELASCANNER_VERSIONE = '([^']+)'/)?.[1];
esito(vSw && vSw === vApp, 'stessa versione in sw.js e versione.js', `${vSw} / ${vApp}`);
const elencoFile = [...sw.match(/FILE_APP = \[([\s\S]*?)\];/)[1].matchAll(/'\.\/([^']*)'/g)].map((m) => m[1]);
const attesi = ['index.html', 'aiuto.html', 'manifest.webmanifest'];
for (const cartella of ['js', 'css', 'icone']) {
  for (const nome of await readdir(new URL(`${cartella}/`, radice))) attesi.push(`${cartella}/${nome}`);
}
const mancanti = attesi.filter((f) => !elencoFile.includes(f));
esito(mancanti.length === 0, 'tutti i file dell’app sono disponibili offline', mancanti.join(', '));

const riscritture = new Map();
const { server, url } = await avviaServer(0, riscritture);
const motori = [
  ['chromium', chromium, devices['Pixel 7']],
  ['webkit', webkit, devices['iPhone 15 Pro']],
];

for (const [nome, motore, telefono] of motori) {
  riscritture.clear();
  console.log(`\n== ${nome} ==`);
  // Profilo su disco: il WebKit "temporaneo" non sa salvare immagini (come la navigazione privata).
  const profilo = await mkdtemp(join(tmpdir(), 'melascanner-'));
  const contesto = await motore.launchPersistentContext(profilo, { ...telefono, locale: 'it-IT' });
  const pagina = await contesto.newPage();
  const errori = [];
  const esterne = [];
  let fotografando = false;
  pagina.on('console', (m) => m.type() === 'error' && !fotografando && errori.push(m.text()));
  // WebKit: lo strumento che scatta le foto inietta uno stile che la nostra CSP blocca.
  // Quell'avviso non viene dall'app, quindi si ignora solo durante lo scatto.
  const foto = async (file, intera = false) => {
    fotografando = true;
    await pagina.screenshot({ path: `${schermate}${file}`, fullPage: intera });
    await pagina.waitForTimeout(200);
    fotografando = false;
  };
  pagina.on('pageerror', (e) => errori.push(e.message));
  contesto.on('request', (r) => {
    if (!/^(data|blob):/.test(r.url()) && new URL(r.url()).origin !== new URL(url).origin) esterne.push(r.url());
  });

  try {
    await pagina.goto(`${url}test/index.html`);
    await pagina.waitForFunction(() => window.risultatiProve);
    for (const r of await pagina.evaluate(() => window.risultatiProve)) esito(r.ok, `archivio: ${r.nome}`, r.errore);

    await pagina.goto(url);
    await pagina.getByText('Nessuna scansione, il micio dorme').waitFor();
    esito(true, 'schermata vuota visibile');

    await pagina.getByRole('button', { name: /Scansiona/ }).click();
    await pagina.getByRole('status').filter({ hasText: 'In arrivo' }).waitFor();
    esito(true, 'il pulsante Scansiona dice "In arrivo"');

    const piccoli = async () => pagina.evaluate(() =>
      [...document.querySelectorAll('button, a[href]:not(.salta), input, select')]
        .filter((e) => e.getClientRects().length)
        .map((e) => ({ t: e.textContent.trim() || e.ariaLabel, r: e.getBoundingClientRect() }))
        .filter(({ r }) => r.height < 44 || r.width < 44)
        .map(({ t, r }) => `${t} ${Math.round(r.width)}x${Math.round(r.height)}`));
    const largo = () => pagina.evaluate(() => document.documentElement.scrollWidth > innerWidth);

    for (const tema of ['light', 'dark']) {
      await pagina.emulateMedia({ colorScheme: tema });
      await pagina.goto(url);
      await pagina.locator('#vuoto').waitFor();
      await foto(`${nome}-${tema}-scansioni.png`);
      let p = await piccoli();
      esito(p.length === 0, `pulsanti da 44 px in Scansioni (${tema})`, p.join(', '));
      await pagina.getByRole('link', { name: 'Impostazioni' }).click();
      await pagina.waitForFunction(() => !document.getElementById('spazio').textContent.includes('Calcolo'));
      await foto(`${nome}-${tema}-impostazioni.png`, true);
      p = await piccoli();
      esito(p.length === 0, `pulsanti da 44 px in Impostazioni (${tema})`, p.join(', '));
      await pagina.goto(`${url}aiuto.html`);
      await foto(`${nome}-${tema}-aiuto.png`, true);
    }

    await pagina.setViewportSize({ width: 320, height: 568 });
    for (const [dove, indirizzo] of [['Scansioni', url], ['Impostazioni', `${url}#impostazioni`], ['Aiuto', `${url}aiuto.html`]]) {
      await pagina.goto(indirizzo);
      esito(!(await largo()), `niente scorrimento laterale a 320 px: ${dove}`);
    }
    await pagina.setViewportSize(telefono.viewport);

    await pagina.goto(`${url}#impostazioni`);
    const scelte = () => pagina.locator('#vista-impostazioni select').evaluateAll((s) => s.map((x) => x.value).join(','));
    await pagina.waitForFunction(() => !document.getElementById('spazio').textContent.includes('Calcolo'));
    esito((await scelte()) === 'a4,magic,media', 'valori predefiniti: A4, Magic Color, Media', await scelte());
    await pagina.selectOption('select[name="qualita"]', 'alta');
    await pagina.waitForTimeout(500); // lascia finire il salvataggio
    await pagina.reload();
    await pagina.waitForFunction(() => !document.getElementById('spazio').textContent.includes('Calcolo'));
    esito((await scelte()) === 'a4,magic,alta', 'la scelta resta dopo il riavvio', await scelte());
    esito((await pagina.textContent('#versione')) === vApp, 'versione mostrata');

    // ---- Offline e aggiornamento ----
    await pagina.goto(url);
    await pagina.evaluate(() => navigator.serviceWorker.ready);
    await pagina.waitForFunction(() => navigator.serviceWorker.controller);
    esito(await pagina.locator('#aggiornamento').isHidden(), 'nessun avviso alla prima installazione');

    // Server spento davvero: vale anche per WebKit.
    server.closeAllConnections();
    await new Promise((ok) => server.close(ok));
    let offline = true;
    try {
      await pagina.reload();
      await pagina.locator('#vuoto').waitFor({ timeout: 8000 });
      await pagina.goto(`${url}aiuto.html`);
      await pagina.getByRole('heading', { name: 'Installa l’app' }).waitFor({ timeout: 8000 });
    } catch (e) { offline = e.message.split('\n')[0]; }
    await new Promise((ok) => server.listen(Number(new URL(url).port), '127.0.0.1', ok));
    esito(offline === true, 'funziona senza server (offline)', offline === true ? '' : offline);

    await pagina.goto(url);
    await pagina.locator('#vuoto').waitFor();
    riscritture.set('sw.js', (s) => s.replace(/VERSIONE = '[^']+'/, "VERSIONE = '999.0.0'"));
    await pagina.evaluate(() => { window.nonRicaricata = true; });
    await pagina.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    await pagina.getByRole('button', { name: 'Nuova versione: aggiorna' }).waitFor();
    esito(await pagina.evaluate(() => window.nonRicaricata), 'propone l’aggiornamento senza ricaricare');
    await Promise.all([
      pagina.waitForEvent('load'),
      pagina.getByRole('button', { name: 'Nuova versione: aggiorna' }).click(),
    ]);
    await pagina.locator('#vuoto').waitFor();
    await pagina.waitForFunction(async () => (await caches.keys()).join() === 'melascanner-app-999.0.0');
    esito(true, 'dopo il tocco passa alla nuova versione');
    await pagina.goto(`${url}#impostazioni`);
    await pagina.waitForFunction(() => !document.getElementById('spazio').textContent.includes('Calcolo'));
    esito((await scelte()) === 'a4,magic,alta', 'i dati restano dopo l’aggiornamento');
  } catch (e) {
    esito(false, 'prova interrotta', e.message.split('\n')[0]);
  }

  esito(esterne.length === 0, 'nessuna richiesta verso altri siti', esterne.join(', '));
  esito(errori.length === 0, 'nessun errore in console (incluse violazioni CSP)', [...new Set(errori)].join(' | '));
  await contesto.close();
  await rm(profilo, { recursive: true, force: true }).catch(() => {});
}

server.closeAllConnections();
server.close();
console.log(fallite ? `\n${fallite} prove fallite.` : '\nTutte le prove sono riuscite.');
process.exit(fallite ? 1 : 0);
