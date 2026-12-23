// Contrôle les liens internes et les ancres du site construit (dist/).
import { readdir, readFile, access } from 'node:fs/promises';
import { join } from 'node:path';
const racine = new URL('../dist/', import.meta.url);
const dossier = decodeURIComponent(racine.pathname).replace(/^\/([A-Za-z]:)/, '$1');
const depot = (process.env.GITHUB_REPOSITORY ?? '').split('/')[1];
const compte = (process.env.GITHUB_REPOSITORY ?? '').split('/')[0];
const base = process.env.SITE_BASE ?? (depot && depot.toLowerCase() !== `${compte.toLowerCase()}.github.io` ? `/${depot}` : '');
const pages = new Map();
for (const f of await readdir(dossier, { recursive: true })) {
  if (!f.endsWith('.html')) continue;
  const html = await readFile(join(dossier, f), 'utf8');
  pages.set('/' + f.replaceAll('\\', '/').replace(/index\.html$/, ''), {
    html, ids: new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])),
  });
}
const erreurs = new Set();
let total = 0;
for (const [page, { html }] of pages) {
  for (const [, brut] of html.matchAll(/\s(?:href|src)="([^"]*)"/g)) {
    const url = brut.replaceAll('&amp;', '&');
    if (!url || /^(https?:|mailto:|data:|\/\/)/.test(url)) continue;
    total++;
    const [chemin, ancre] = url.split('#');
    let cible = page;
    if (chemin) {
      if (!chemin.startsWith('/')) { erreurs.add(`${page} : lien relatif ${url}`); continue; }
      if (base && base !== '/' && !chemin.startsWith(`${base}/`)) { erreurs.add(`${page} : préfixe absent ${url}`); continue; }
      cible = decodeURIComponent(base && base !== '/' ? chemin.slice(base.length) : chemin).split('?')[0];
    }
    if (!pages.has(cible)) {
      await access(join(dossier, cible)).catch(() => erreurs.add(`${page} : introuvable ${url}`));
      continue;
    }
    if (ancre && !pages.get(cible).ids.has(decodeURIComponent(ancre))) erreurs.add(`${page} : ancre absente ${url}`);
  }
}
if (erreurs.size) { console.error([...erreurs].join('\n')); process.exit(1); }
console.log(`${pages.size} pages, ${total} liens internes : tout est bon.`);
