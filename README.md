# Manuels OS

Manuels d'installation et de configuration en français : Proxmox, Windows Server, Debian, Ubuntu, AlmaLinux, OPNsense, Pelican, Docker, Nextcloud, TrueNAS et d'autres.

- **48 guides et mémos** avec schémas, écrans simplifiés, étapes et dépannage
- **4 outils interactifs** : sous-réseaux, DHCP Kea, IP fixe, VM Proxmox
- **« Mon lab »** : le lecteur entre ses adresses et son domaine une fois, tous les guides s'y adaptent
- **Un script** qui crée les machines du lab sur Proxmox : `public/scripts/creer-lab.sh`

## Mettre en ligne

1. Envoyez ce dossier dans un dépôt GitHub, branche `main`.
2. Dans **Settings → Pages → Source**, choisissez **GitHub Actions**.
3. Le site est publié à chaque envoi. L'adresse se déduit du nom du dépôt : rien à configurer.

## Travailler en local

```bash
npm install
npm run dev        # http://localhost:4321
npm test           # calculs et personnalisation
npm run build
npm run verifier   # syntaxe des commandes, liens internes et ancres
```

`npm run verifier` demande `bash` et PowerShell.

## Ajouter un guide

1. Créez `src/content/docs/categorie/mon-guide.mdx`, en copiant un guide existant.
2. Ajoutez-le dans `src/data/menu.mjs` : il apparaît dans le menu et sur l'accueil.

| Composant | Rôle |
|---|---|
| `<Fiche>` | Machine, version suivie, prérequis, sources |
| `<Ecran>` | Reproduction simplifiée d'un écran, `*` devant l'élément à choisir |
| `<Schema>` | Schéma en blocs, dessiné à la construction |
| `<Echange>` | Messages entre deux machines |

Utilisez toujours les valeurs d'exemple `10.10.10.x`, `exemple.fr`, `ad.exemple.fr`, `EXEMPLE` et `adminlab` : ce sont elles que « Mon lab » remplace.

## Versions suivies

Vérifiées en décembre 2026 : Proxmox VE 9.3, Debian 13.8, Ubuntu 26.04.1, OPNsense 26.7, Pelican 1.x, Windows Server 2025.
