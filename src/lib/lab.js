/** « Mon lab » : remplace les valeurs d'exemple des guides par celles du lecteur. */
export const DEFAUTS = {
  reseau: '10.10.10',
  domaine: 'exemple.fr',
  ad: 'ad.exemple.fr',
  netbios: 'EXEMPLE',
  admin: 'adminlab',
};
const CLE = 'manuels-os:lab';

const HOTE = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/i;
export const CONTROLES = {
  reseau: (v) => {
    const o = v.split('.');
    if (o.length !== 3 || !o.every((n) => /^(0|[1-9]\d{0,2})$/.test(n) && +n < 256)) return 'Trois nombres de 0 à 255, comme 192.168.1';
    const [a, b] = o.map(Number);
    const prive = a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
    return prive ? '' : 'Choisissez une plage privée : 10.x.x, 172.16 à 172.31 ou 192.168.x';
  },
  domaine: (v) => (HOTE.test(v) ? '' : 'Un nom de domaine, comme exemple.fr'),
  ad: (v) => (HOTE.test(v) ? '' : 'Un nom de domaine, comme ad.exemple.fr'),
  netbios: (v) => (/^[A-Z0-9][A-Z0-9-]{0,14}$/.test(v) ? '' : '15 caractères au plus : majuscules, chiffres ou tirets'),
  admin: (v) => (/^[a-z][a-z0-9-]{0,30}$/.test(v) ? '' : 'Minuscules, chiffres ou tirets, en commençant par une lettre'),
};

const MOTIF = /10\.10\.10\.in-addr\.arpa|DC=ad,DC=exemple,DC=fr|ad\.exemple\.fr|exemple\.fr|\bEXEMPLE\b|\badminlab\b|(?<![\d.])10\.10\.10(?!\d)/g;

export function correspondances(lab) {
  return {
    '10.10.10.in-addr.arpa': `${lab.reseau.split('.').reverse().join('.')}.in-addr.arpa`,
    'DC=ad,DC=exemple,DC=fr': lab.ad.split('.').map((p) => `DC=${p}`).join(','),
    'ad.exemple.fr': lab.ad,
    'exemple.fr': lab.domaine,
    EXEMPLE: lab.netbios,
    adminlab: lab.admin,
    '10.10.10': lab.reseau,
  };
}

export const adapter = (texte, lab) => {
  const table = correspondances(lab);
  return texte.replace(MOTIF, (m) => table[m]);
};

/**
 * Adapte une suite de morceaux de texte contigus. La coloration syntaxique peut
 * couper « 10.10.10.1 » en plusieurs balises : la valeur est alors écrite dans
 * le premier morceau et retirée des suivants.
 */
export function adapterMorceaux(morceaux, lab) {
  const table = correspondances(lab);
  const tout = morceaux.join('');
  const debuts = [];
  morceaux.reduce((n, m) => (debuts.push(n), n + m.length), 0);
  const trouvailles = [...tout.matchAll(MOTIF)].map((m) => [m.index, m.index + m[0].length, table[m[0]]]);
  return morceaux.map((texte, i) => {
    const d = debuts[i];
    const f = d + texte.length;
    let sortie = '';
    let curseur = d;
    for (const [a, b, valeur] of trouvailles) {
      if (b <= d || a >= f) continue;
      sortie += tout.slice(curseur, Math.max(a, d));
      if (a >= d) sortie += valeur;
      curseur = Math.min(b, f);
    }
    return sortie + tout.slice(curseur, f);
  });
}

export function lireLab() {
  try {
    const lu = JSON.parse(localStorage.getItem(CLE) ?? '{}');
    const lab = { ...DEFAUTS };
    for (const c of Object.keys(DEFAUTS)) if (typeof lu[c] === 'string' && !CONTROLES[c](lu[c])) lab[c] = lu[c];
    return lab;
  } catch {
    return { ...DEFAUTS };
  }
}
export function ecrireLab(lab) {
  try { localStorage.setItem(CLE, JSON.stringify(lab)); } catch { /* navigation privée */ }
}

const CLE_FINI = 'manuels-os:termines';
export function lireTermines() {
  try {
    const l = JSON.parse(localStorage.getItem(CLE_FINI) ?? '[]');
    return new Set(Array.isArray(l) ? l : []);
  } catch { return new Set(); }
}
export function ecrireTermines(ens) {
  try { localStorage.setItem(CLE_FINI, JSON.stringify([...ens])); } catch { /* navigation privée */ }
}
