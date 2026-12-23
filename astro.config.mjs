import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { menu } from './src/data/menu.mjs';

// Sur GitHub Actions, GITHUB_REPOSITORY vaut « compte/depot » : l'adresse et le
// préfixe du site s'en déduisent, donc rien à modifier si le dépôt est renommé.
const [compte, depot] = (process.env.GITHUB_REPOSITORY ?? '').split('/');
const siteUtilisateur = depot && depot.toLowerCase() === `${compte.toLowerCase()}.github.io`;
const base = process.env.SITE_BASE ?? (depot && !siteUtilisateur ? `/${depot}` : '/');
const site = process.env.SITE_URL ?? (compte ? `https://${compte.toLowerCase()}.github.io` : 'http://localhost:4321');
const urlDepot = compte ? `https://github.com/${compte}/${depot}` : undefined;

/** Ajoute le préfixe du dépôt aux liens internes écrits « /comme/ceci/ ». */
function prefixerLiens() {
  return {
    name: 'prefixer-liens',
    hooks: {
      'astro:build:done': async ({ dir }) => {
        const prefixe = base.replace(/\/$/, '');
        if (!prefixe) return;
        const racine = fileURLToPath(dir);
        const fichiers = (await readdir(racine, { recursive: true })).filter((f) => f.endsWith('.html'));
        await Promise.all(
          fichiers.map(async (f) => {
            const chemin = join(racine, f);
            const html = await readFile(chemin, 'utf8');
            const sortie = html.replace(/(\s(?:href|src)=")(\/(?!\/)[^"]*)/g, (tout, attr, url) =>
              url === prefixe || url.startsWith(`${prefixe}/`) ? tout : `${attr}${prefixe}${url}`
            );
            if (sortie !== html) await writeFile(chemin, sortie);
          })
        );
      },
    },
  };
}

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  integrations: [
    starlight({
      title: 'Manuels OS',
      description:
        "Manuels d'installation et de configuration en français : Windows Server, Debian, Proxmox, OPNsense, Pelican et plus.",
      favicon: '/favicon.svg',
      locales: { root: { label: 'Français', lang: 'fr' } },
      social: urlDepot ? [{ icon: 'github', label: 'GitHub', href: urlDepot }] : [],
      editLink: urlDepot ? { baseUrl: `${urlDepot}/edit/main/` } : undefined,
      lastUpdated: false,
      tableOfContents: { minHeadingLevel: 2, maxHeadingLevel: 3 },
      customCss: [
        '@fontsource-variable/archivo/wdth.css',
        '@fontsource-variable/atkinson-hyperlegible-next/index.css',
        '@fontsource-variable/atkinson-hyperlegible-mono/index.css',
        './src/styles/site.css',
      ],
      components: {
        SocialIcons: './src/components/surcharges/EnTeteActions.astro',
        Pagination: './src/components/surcharges/FinDePage.astro',
      },
      expressiveCode: {
        themes: ['github-dark-default', 'github-light-default'],
        styleOverrides: { borderRadius: '4px', codeFontSize: '0.875rem' },
      },
      sidebar: menu,
    }),
    prefixerLiens(),
  ],
});
