import { adapter, adapterMorceaux, CONTROLES, DEFAUTS, ecrireLab, ecrireTermines, lireLab, lireTermines } from './lab.js';

/* ---------- Valeurs « Mon lab » ---------- */
const BLOCS = 'p,li,td,th,dt,dd,div,text,tspan,pre,h1,h2,h3,h4,summary,label,figcaption,.etiquette > span';
let groupes = null;

function recenser() {
  const racine = document.querySelector('.sl-markdown-content');
  if (!racine) return [];
  const marcheur = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) =>
      n.parentElement.closest('.outil,script,style,[data-fixe]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  const liste = [];
  let bloc, courant;
  while (marcheur.nextNode()) {
    const n = marcheur.currentNode;
    const b = n.parentElement.closest(BLOCS);
    if (b !== bloc || !courant) liste.push((courant = { noeuds: [], origine: [] }));
    bloc = b;
    courant.noeuds.push(n);
    courant.origine.push(n.data);
  }
  return liste.filter((g) => adapter(g.origine.join(''), { ...DEFAUTS, reseau: '1.2.3', domaine: 'x.y', ad: 'z.x.y', netbios: 'Q', admin: 'q' }) !== g.origine.join(''));
}

function appliquer(lab) {
  groupes ??= recenser();
  for (const g of groupes) adapterMorceaux(g.origine, lab).forEach((t, i) => { if (g.noeuds[i].data !== t) g.noeuds[i].data = t; });
  document.querySelectorAll('.expressive-code button[data-code]').forEach((b) => {
    b.dataset.origine ??= b.dataset.code;
    b.dataset.code = adapter(b.dataset.origine, lab);
  });
  document.dispatchEvent(new CustomEvent('lab:change', { detail: lab }));
}

const fenetre = document.getElementById('mon-lab');
if (fenetre) {
  const form = fenetre.querySelector('form');
  const remplir = (lab) => { for (const c of Object.keys(DEFAUTS)) form.elements[c].value = lab[c]; valider(); };
  const lire = () => Object.fromEntries(Object.keys(DEFAUTS).map((c) => [c, form.elements[c].value.trim()]));
  const valider = () => {
    let ok = true;
    for (const [c, v] of Object.entries(lire())) {
      const erreur = CONTROLES[c](v);
      form.elements[c].setAttribute('aria-invalid', erreur ? 'true' : 'false');
      form.querySelector(`[data-erreur="${c}"]`).textContent = erreur;
      if (erreur) ok = false;
    }
    return ok;
  };
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-ouvrir-lab]')) { remplir(lireLab()); fenetre.showModal(); }
  });
  form.addEventListener('input', valider);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!valider()) return form.querySelector('[aria-invalid="true"]').focus();
    ecrireLab(lire());
    appliquer(lireLab());
    fenetre.close();
  });
  fenetre.querySelector('[data-defauts]').addEventListener('click', () => remplir(DEFAUTS));
  fenetre.querySelector('[data-fermer]').addEventListener('click', () => fenetre.close());
}
appliquer(lireLab());

/* ---------- Guides terminés ---------- */
function peindreTermines() {
  const finis = lireTermines();
  document.querySelectorAll('.sidebar-content a[href]').forEach((a) => {
    const fini = [...finis].some((id) => a.pathname.endsWith(`/${id}/`));
    a.toggleAttribute('data-fini', fini);
  });
  document.querySelectorAll('[data-led]').forEach((l) => l.toggleAttribute('data-allumee', finis.has(l.dataset.led)));
  document.querySelectorAll('[data-compte]').forEach((c) => {
    const ids = c.dataset.compte.split(' ');
    c.textContent = `${ids.filter((i) => finis.has(i)).length}/${ids.length}`;
  });
  document.querySelectorAll('[data-terminer]').forEach((b) => {
    const oui = finis.has(b.dataset.terminer);
    b.setAttribute('aria-pressed', String(oui));
    b.textContent = oui ? '✓ Guide terminé' : 'Marquer ce guide comme terminé';
  });
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-terminer]');
  if (!b) return;
  const finis = lireTermines();
  finis.has(b.dataset.terminer) ? finis.delete(b.dataset.terminer) : finis.add(b.dataset.terminer);
  ecrireTermines(finis);
  peindreTermines();
});
peindreTermines();
