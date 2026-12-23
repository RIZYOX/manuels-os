/** Relie un formulaire d'outil à une fonction qui renvoie { texte } ou { erreurs }. */
import { adapter, lireLab } from './lab.js';

export function relier(racine, calculer) {
  const form = racine.querySelector('form');
  const sortie = racine.querySelector('.sortie');
  const erreur = racine.querySelector('.erreur');
  const copier = racine.querySelector('[data-copier]');
  const champs = [...form.elements].filter((c) => c.name);
  // Les valeurs de départ suivent « Mon lab » tant que le lecteur n'y a pas touché.
  const poser = (lab) => champs.forEach((c) => {
    if (!c.dataset.touche && c.tagName !== 'SELECT') c.value = adapter(c.defaultValue, lab);
    if (c.placeholder) c.placeholder = adapter((c.dataset.modele ??= c.placeholder), lab);
  });
  const maj = () => {
    const r = calculer(Object.fromEntries(champs.map((c) => [c.name, c.value.trim()])));
    erreur.textContent = (r.erreurs ?? []).join(' ');
    sortie.hidden = !!r.erreurs;
    if (copier) copier.disabled = !!r.erreurs;
    if (r.texte !== undefined) sortie.textContent = r.texte;
  };
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', (e) => { e.target.dataset.touche = '1'; maj(); });
  copier?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(sortie.textContent);
      copier.textContent = 'Copié';
    } catch {
      getSelection().selectAllChildren(sortie);
      copier.textContent = 'Sélectionné : Ctrl + C';
    }
    setTimeout(() => (copier.textContent = copier.dataset.copier), 1800);
  });
  document.addEventListener('lab:change', (e) => { poser(e.detail); maj(); });
  poser(lireLab());
  maj();
  return maj;
}
