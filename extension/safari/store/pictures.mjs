// The App Store pictures: the real extension on a made-up page, drawn by WebKit. node extension/safari/store/pictures.mjs
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { drive } from '../driver.mjs';

const TEXTS = {
  en: {
    nav: ['Bread', 'Cakes', 'Visit us'], title: 'Fresh bread, baked evry morning', fixed: 'Fresh bread, baked every morning',
    lead: 'Our oven is on from four. By seven the shelves are full of sourdough, rye and seeded loaves.',
    hours: 'Opening hours', open: 'Monday to Saturday, 7:00 to 14:00', order: 'Order for the weekend', by: 'Call us by Thursday evening.',
    note: 'Please use the photo with the new loaf',
  },
  it: {
    nav: ['Pane', 'Dolci', 'Dove siamo'], title: 'Pane fresco, sfornato ogni matina', fixed: 'Pane fresco, sfornato ogni mattina',
    lead: 'Il forno è acceso dalle quattro. Alle sette gli scaffali sono pieni di pane a lievito madre, segale e semi.',
    hours: 'Orari', open: 'Da lunedì a sabato, 7:00 - 14:00', order: 'Ordini per il fine settimana', by: 'Chiamaci entro giovedì sera.',
    note: 'Usate la foto con la pagnotta nuova',
  },
};
const LOAF = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 330"><path fill="#ecd9bd" d="M0 0h460v330H0z"/><path fill="#d6b98f" d="M0 250h460v80H0z"/>
<path fill="#a8662f" d="M70 255c-28-86 44-160 160-160s188 74 160 160z"/><path fill="none" stroke="#f0cf9c" stroke-width="13" stroke-linecap="round" d="M140 195q10-48 42-66M212 195q6-48 32-70M284 197q4-42 22-60"/></svg>`;
const html = (lang, t) => `<!doctype html><html lang="${lang}"><meta charset="utf-8"><title>${t.title}</title><style>
body { margin: 0; font: 18px/1.5 Georgia, serif; color: #33261a; background: #fbf6ee; }
header { display: flex; justify-content: space-between; padding: 24px 64px; font-size: 17px; } nav { display: flex; gap: 32px; }
main { display: grid; grid-template-columns: 1fr 460px; gap: 56px; padding: 32px 64px; align-items: start; }
h1 { margin: 0 0 16px; font-size: 52px; line-height: 1.1; } h2 { margin: 0; font-size: 21px; } p { margin: 0 0 20px; }
img { width: 100%; border-radius: 6px; } section { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 24px; }
</style><header><b>Forno Aurora</b><nav>${t.nav.map((x) => `<span>${x}</span>`).join('')}</nav></header>
<main><div><h1>${t.title}</h1><p>${t.lead}</p></div><div><img src="/loaf.svg" alt=""><section><div><h2>${t.hours}</h2><p>${t.open}</p></div><div><h2>${t.order}</h2><p>${t.by}</p></div></section></div></main></html>`;

const server = createServer(({ url }, response) => {
  const lang = url.slice(1);
  if (TEXTS[lang]) response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html(lang, TEXTS[lang]));
  else response.writeHead(url === '/loaf.svg' ? 200 : 404, { 'Content-Type': 'image/svg+xml' }).end(LOAF);
});
await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
const { send, page, until, open, close } = await drive();
const picture = async (name) => {
  await new Promise((resolve) => { setTimeout(resolve, 300); });
  await send('picture', fileURLToPath(new URL(name, import.meta.url)));
};
try {
  for (const [lang, t] of Object.entries(TEXTS)) {
    await open(`http://localhost:${server.address().port}/${lang}`);
    await send('press');
    await until(() => page("document.documentElement.classList.contains('review-on')"));
    await page(`($('h1').click(), $('h1').textContent = ${JSON.stringify(t.fixed)}, 0)`);
    await picture(`1-edit-${lang}.jpg`);
    await page("ui.querySelector('[data-review-save]').click()");
    await page(`($('img').click(), ui.querySelector('[data-review-comment]').value = ${JSON.stringify(t.note)}, ui.querySelector('[data-review-save]').click())`);
    await page("ui.querySelector('[data-review-copy-prompt]').click()");
    await picture(`2-list-${lang}.jpg`);
    await page('localStorage.clear()');
  }
} finally { close(); server.close(); }
