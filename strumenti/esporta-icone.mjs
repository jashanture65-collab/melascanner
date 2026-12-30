// Crea i PNG delle icone a partire da icone/logo.svg.  Uso: npm run icone
import { chromium } from 'playwright';
import { readFile, writeFile } from 'node:fs/promises';

const radice = new URL('../', import.meta.url);
const svg = await readFile(new URL('icone/logo.svg', radice), 'utf8');
const formati = {
  'icona-48.png': 48,
  'apple-touch-icon.png': 180,
  'icona-192.png': 192,
  'icona-512.png': 512,
};

const browser = await chromium.launch();
const pagina = await browser.newPage();
for (const [nome, lato] of Object.entries(formati)) {
  await pagina.setViewportSize({ width: lato, height: lato });
  await pagina.setContent(
    `<style>body{margin:0}svg{display:block;width:${lato}px;height:${lato}px}</style>${svg}`);
  await writeFile(new URL(`icone/${nome}`, radice), await pagina.screenshot());
}
await browser.close();
console.log('Icone create.');
