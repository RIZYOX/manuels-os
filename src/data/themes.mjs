/** Un thème par groupe du menu : ancre sur l'accueil, résumé et vraie capture (facultative). */
export const themes = {
  'Commencer ici': { id: 'commencer', resume: 'Choisir un système, dessiner le réseau et préparer ses outils.' },
  Proxmox: { id: 'proxmox', resume: 'Une machine physique qui fait tourner toutes les autres.', img: 'cluster/quorum-ok' },
  Windows: { id: 'windows', resume: 'Active Directory, GPO, fichiers, bureau à distance et sécurité.', img: 'win11/w33-bureau' },
  Linux: { id: 'linux', resume: 'Serveurs Debian, Ubuntu et AlmaLinux, et PC de tous les jours.', img: 'ubuntu-bureau/40-bureau' },
  'Pare-feu': { id: 'pare-feu', resume: 'OPNsense entre Internet et vos machines : VLAN, règles et VPN.', img: 'opnsense/regles' },
  Services: { id: 'services', resume: 'Photos, fichiers, mots de passe, supervision, NAS et serveurs de jeu.', img: 'immich/im12' },
  Sécurité: { id: 'securite', resume: 'Surveiller ses machines, et un réseau fermé pour s’entraîner.', img: 'wazuh/14-accueil' },
  'Outils interactifs': { id: 'outils', resume: 'Des formulaires qui écrivent la configuration à votre place.' },
  'Dépannage et mémos': { id: 'memos', resume: 'Quand ça ne marche pas, et les commandes à garder sous la main.' },
};
