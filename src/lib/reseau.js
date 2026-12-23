/** Calculs IPv4 et écriture de configurations. Sans dépendance ni accès à la page, donc testable. */
export function ipVersNombre(ip) {
  const o = String(ip).trim().split('.');
  if (o.length !== 4 || !o.every((n) => /^(0|[1-9]\d{0,2})$/.test(n) && +n < 256)) return null;
  return o.reduce((n, x) => n * 256 + +x, 0);
}
export const nombreVersIp = (n) => [24, 16, 8, 0].map((d) => Math.floor(n / 2 ** d) % 256).join('.');

export function analyserCidr(texte) {
  const [ip, p, reste] = String(texte).trim().split('/');
  const n = ipVersNombre(ip ?? '');
  if (n === null || reste !== undefined || !/^\d{1,2}$/.test(p ?? '') || +p > 32) return null;
  const prefixe = +p;
  const taille = 2 ** (32 - prefixe);
  const reseau = Math.floor(n / taille) * taille;
  const fin = reseau + taille - 1;
  const petit = prefixe >= 31;
  return {
    ip, prefixe, taille, reseau, fin,
    masque: nombreVersIp(2 ** 32 - taille),
    inverse: nombreVersIp(taille - 1),
    premiere: petit ? reseau : reseau + 1,
    derniere: petit ? fin : fin - 1,
    hotes: petit ? taille : taille - 2,
  };
}

const PLAGES = [
  ['10.0.0.0/8', 'Privée'], ['172.16.0.0/12', 'Privée'], ['192.168.0.0/16', 'Privée'],
  ['100.64.0.0/10', 'Partagée par le fournisseur (CGNAT)'], ['127.0.0.0/8', 'Boucle locale'],
  ['169.254.0.0/16', 'Automatique, sans DHCP'], ['224.0.0.0/4', 'Multidiffusion'], ['240.0.0.0/4', 'Réservée'],
  ['0.0.0.0/8', 'Réservée'], ['192.0.2.0/24', 'Documentation'], ['198.51.100.0/24', 'Documentation'], ['203.0.113.0/24', 'Documentation'],
];
export function nature(n) {
  for (const [c, nom] of PLAGES) { const r = analyserCidr(c); if (n >= r.reseau && n <= r.fin) return nom; }
  return 'Publique';
}

/** Découpe un réseau en 2^k sous-réseaux égaux. */
export function decouper(r, nombre) {
  const bits = Math.ceil(Math.log2(nombre));
  const prefixe = r.prefixe + bits;
  if (!Number.isInteger(nombre) || nombre < 2 || prefixe > 30) return null;
  const pas = 2 ** (32 - prefixe);
  return Array.from({ length: 2 ** bits }, (_, i) => analyserCidr(`${nombreVersIp(r.reseau + i * pas)}/${prefixe}`));
}

const DOMAINE = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/i;
const CARTE = /^[A-Za-z0-9._-]{1,15}$/;
const MAC = /^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i;
const listeIp = (t) => String(t).split(/[\s,;]+/).filter(Boolean);

/** Renvoie { texte } ou { erreurs }. */
export function configKea(v) {
  const erreurs = [];
  const r = analyserCidr(v.reseau);
  if (!r || r.prefixe > 30) erreurs.push('Réseau : écrivez-le comme 10.10.10.0/24.');
  if (!CARTE.test(v.carte)) erreurs.push('Carte réseau : un nom comme ens18.');
  if (v.domaine && !DOMAINE.test(v.domaine)) erreurs.push('Domaine : un nom comme ad.exemple.fr.');
  const dedans = (ip, nom) => {
    const n = ipVersNombre(ip);
    if (n === null) erreurs.push(`${nom} : « ${ip} » n’est pas une adresse IPv4.`);
    else if (r && (n < r.premiere || n > r.derniere)) erreurs.push(`${nom} : ${ip} est hors du réseau ${v.reseau}.`);
    return n;
  };
  const passerelle = dedans(v.passerelle, 'Passerelle');
  const debut = dedans(v.debut, 'Première adresse');
  const fin = dedans(v.fin, 'Dernière adresse');
  if (debut !== null && fin !== null && debut > fin) erreurs.push('La première adresse doit être avant la dernière.');
  if (passerelle !== null && debut !== null && fin !== null && passerelle >= debut && passerelle <= fin) erreurs.push('La passerelle est dans la plage distribuée : décalez la plage.');
  const dns = listeIp(v.dns);
  if (!dns.length || dns.some((d) => ipVersNombre(d) === null)) erreurs.push('DNS : une ou plusieurs adresses, séparées par des virgules.');
  const heures = Number(v.bail);
  if (!Number.isInteger(heures) || heures < 1 || heures > 720) erreurs.push('Durée du bail : de 1 à 720 heures.');

  const vues = { mac: new Set(), ip: new Set() };
  const reservations = String(v.reservations ?? '').split('\n').map((l) => l.trim()).filter(Boolean).map((l, i) => {
    const [mac, ip, nom, trop] = l.split(/[\s,;]+/);
    const ou = `Réservation ${i + 1}`;
    if (!MAC.test(mac ?? '')) erreurs.push(`${ou} : adresse MAC invalide.`);
    const m = (mac ?? '').toLowerCase().replaceAll('-', ':');
    dedans(ip ?? '', ou);
    if (trop || (nom && !DOMAINE.test(nom))) erreurs.push(`${ou} : format « MAC adresse nom ».`);
    if (vues.mac.has(m) || vues.ip.has(ip)) erreurs.push(`${ou} : adresse déjà utilisée plus haut.`);
    vues.mac.add(m); vues.ip.add(ip);
    return { 'hw-address': m, 'ip-address': ip, ...(nom ? { hostname: nom } : {}) };
  });
  if (erreurs.length) return { erreurs };

  const bail = heures * 3600;
  return {
    texte: JSON.stringify({
      Dhcp4: {
        'interfaces-config': { interfaces: [v.carte] },
        'lease-database': { type: 'memfile', persist: true, name: '/var/lib/kea/kea-leases4.csv', 'lfc-interval': 3600 },
        'valid-lifetime': bail,
        'renew-timer': bail / 2,
        'rebind-timer': Math.floor(bail * 0.875),
        authoritative: true,
        'option-data': [
          ...(v.domaine ? [{ name: 'domain-name', data: v.domaine }] : []),
          { name: 'domain-name-servers', data: dns.join(', ') },
        ],
        subnet4: [{
          id: 1,
          subnet: `${nombreVersIp(r.reseau)}/${r.prefixe}`,
          pools: [{ pool: `${v.debut.trim()} - ${v.fin.trim()}` }],
          'option-data': [{ name: 'routers', data: v.passerelle.trim() }],
          ...(reservations.length ? { reservations } : {}),
        }],
        loggers: [{ name: 'kea-dhcp4', severity: 'INFO', 'output-options': [{ output: 'stdout' }] }],
      },
    }, null, 2),
  };
}

export function configIp(v) {
  const erreurs = [];
  const r = analyserCidr(v.adresse);
  if (!r) erreurs.push('Adresse : écrivez-la avec le masque, comme 10.10.10.20/24.');
  else if (r.prefixe < 31 && [r.reseau, r.fin].includes(ipVersNombre(r.ip))) erreurs.push('Cette adresse désigne le réseau entier : prenez-en une autre.');
  const p = ipVersNombre(v.passerelle);
  if (p === null) erreurs.push('Passerelle : une adresse comme 10.10.10.1.');
  else if (r && (p < r.reseau || p > r.fin)) erreurs.push('La passerelle doit être dans le même réseau que la machine.');
  else if (r && p === ipVersNombre(r.ip)) erreurs.push('La passerelle et la machine ne peuvent pas avoir la même adresse.');
  const dns = listeIp(v.dns);
  if (!dns.length || dns.some((d) => ipVersNombre(d) === null)) erreurs.push('DNS : une ou plusieurs adresses, séparées par des virgules.');
  const carteOk = v.systeme === 'windows' ? /^[\p{L}\p{N} ._()#-]{1,64}$/u : CARTE;
  if (!carteOk.test(v.carte)) erreurs.push('Carte réseau : nom invalide.');
  if (erreurs.length) return { erreurs };
  const a = `${r.ip}/${r.prefixe}`;
  const g = v.passerelle.trim();
  const c = v.carte;
  const textes = {
    debian: `# /etc/network/interfaces\nsource /etc/network/interfaces.d/*\n\nauto lo\niface lo inet loopback\n\nauto ${c}\niface ${c} inet static\n    address ${a}\n    gateway ${g}\n\n# /etc/resolv.conf\n${dns.map((d) => `nameserver ${d}`).join('\n')}\n\n# Appliquer : sudo systemctl restart networking`,
    ubuntu: `# /etc/netplan/01-lab.yaml\nnetwork:\n  version: 2\n  ethernets:\n    ${c}:\n      dhcp4: false\n      addresses: [${a}]\n      routes:\n        - to: default\n          via: ${g}\n      nameservers:\n        addresses: [${dns.join(', ')}]\n\n# Appliquer : sudo chmod 600 /etc/netplan/01-lab.yaml && sudo netplan try`,
    alma: `sudo nmcli connection modify ${c} ipv4.method manual \\\n  ipv4.addresses ${a} ipv4.gateway ${g} ipv4.dns "${dns.join(' ')}"\nsudo nmcli connection up ${c}`,
    windows: `$carte = '${c}'\nSet-NetIPInterface -InterfaceAlias $carte -AddressFamily IPv4 -Dhcp Disabled\nRemove-NetIPAddress -InterfaceAlias $carte -AddressFamily IPv4 -Confirm:$false -ErrorAction SilentlyContinue\nRemove-NetRoute -InterfaceAlias $carte -DestinationPrefix 0.0.0.0/0 -Confirm:$false -ErrorAction SilentlyContinue\nNew-NetIPAddress -InterfaceAlias $carte -IPAddress ${r.ip} -PrefixLength ${r.prefixe} -DefaultGateway ${g}\nSet-DnsClientServerAddress -InterfaceAlias $carte -ServerAddresses ${dns.join(', ')}`,
  };
  return textes[v.systeme] ? { texte: textes[v.systeme] } : { erreurs: ['Système inconnu.'] };
}

export function commandeVm(v) {
  const erreurs = [];
  const entier = (x, min, max, nom) => { const n = Number(x); if (!Number.isInteger(n) || n < min || n > max) erreurs.push(`${nom} : un nombre entier de ${min} à ${max}.`); return n; };
  const id = entier(v.id, 100, 999999999, 'Identifiant');
  const coeurs = entier(v.coeurs, 1, 128, 'Cœurs');
  const memoire = entier(v.memoire, 1, 1024, 'Mémoire (Go)');
  const disque = entier(v.disque, 4, 65536, 'Disque (Go)');
  if (!DOMAINE.test(v.nom)) erreurs.push('Nom : lettres, chiffres et tirets, sans espace.');
  if (!/^[A-Za-z][A-Za-z0-9._-]*$/.test(v.stockage)) erreurs.push('Stockage : un nom comme local-lvm.');
  if (!/^[A-Za-z][A-Za-z0-9._-]{0,14}$/.test(v.pont)) erreurs.push('Pont réseau : un nom comme vmbr1.');
  if (v.iso && !/^[\w.+-]+\.iso$/i.test(v.iso)) erreurs.push('ISO : le nom du fichier seul, sans espace, terminé par .iso.');
  const vlan = v.vlan ? entier(v.vlan, 1, 4094, 'VLAN') : 0;
  if (erreurs.length) return { erreurs };
  const s = v.stockage;
  const S = {
    linux: { os: 'l26', cles: 1, cpu: 'host' },
    windows: { os: 'win11', cles: 1, cpu: 'x86-64-v3' },
    opnsense: { os: 'other', cles: 0, cpu: 'host' },
  }[v.systeme];
  if (!S) return { erreurs: ['Système inconnu.'] };
  const lignes = [
    `qm create ${id} --name ${v.nom} --ostype ${S.os} --machine q35 --bios ovmf`,
    `--efidisk0 ${s}:1,efitype=4m,pre-enrolled-keys=${S.cles}`,
    ...(v.systeme === 'windows' ? [`--tpmstate0 ${s}:1,version=v2.0`] : []),
    `--cpu ${S.cpu} --cores ${coeurs} --memory ${memoire * 1024}`,
    `--scsihw virtio-scsi-single --scsi0 ${s}:${disque},discard=on,iothread=1,ssd=1`,
    `--net0 virtio,bridge=${v.pont}${vlan ? `,tag=${vlan}` : ''}`,
    ...(v.systeme === 'opnsense' ? [] : ['--agent enabled=1']),
    ...(v.iso ? [`--ide2 local:iso/${v.iso},media=cdrom`] : []),
    ...(v.systeme === 'windows' ? ['--ide0 local:iso/virtio-win.iso,media=cdrom'] : []),
    v.iso ? "--boot 'order=scsi0;ide2' --onboot 1" : '--boot order=scsi0 --onboot 1',
  ];
  return { texte: `${lignes.join(' \\\n  ')}\nqm start ${id}` };
}
