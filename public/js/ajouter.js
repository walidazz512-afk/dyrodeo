// Espace gérant : formulaire « Ajouter un produit ».
import base from './donnees.js';
import { collections, rayons } from './config.js';
import { TAILLES, dh, somme, identifiant } from './logique.js';
import { h } from './boutique.js';
import { nouvelles, lienProduit } from './ajouts.js';

const $ = id => document.getElementById(id);
const GRILLES = { lettres: ['S', 'M', 'L', 'XL'], unique: ['Unique'], telephone: TAILLES.filter(t => /^(iPhone|Galaxy)/.test(t)) };
const LARGEUR = 720, HAUTEUR = 900, POIDS_MAX = 120000;   // 120 000 caractères : environ 90 Ko
const f = $('nouveau');
let photo = '', enCours = null, produits = [];

// La photo est recadrée en portrait 4:5 puis compressée ici, avant l'envoi.
async function preparer(fichier) {
  const url = await new Promise((ok, non) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = non; r.readAsDataURL(fichier); });
  const img = new Image(); img.src = url; await img.decode();
  const c = document.createElement('canvas'), x = c.getContext('2d');
  for (const echelle of [1, 0.8, 0.65, 0.5]) {
    c.width = LARGEUR * echelle; c.height = HAUTEUR * echelle;
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    const k = Math.max(c.width / img.naturalWidth, c.height / img.naturalHeight), l = img.naturalWidth * k, t = img.naturalHeight * k;
    x.drawImage(img, (c.width - l) / 2, (c.height - t) / 2, l, t);
    for (const [type, q] of [['image/webp', 0.8], ['image/webp', 0.65], ['image/jpeg', 0.75], ['image/jpeg', 0.6]]) {
      const d = c.toDataURL(type, q);
      if (d.startsWith(`data:${type}`) && d.length <= POIDS_MAX) return d;
    }
  }
  throw new Error('photo trop lourde');
}

const genre = () => f.querySelector('[name=n-genre]:checked').value;
function afficherStocks(valeurs = {}) {
  $('n-stocks').innerHTML = GRILLES[genre()].map(t => `<label>${t === 'Unique' ? 'Quantité' : t}<input type="number" inputmode="numeric" min="0" step="1" value="${Number(valeurs[t]) || 0}" data-n-taille="${t}"></label>`).join('');
}
function afficherCollections(choix) {
  const l = [...collections, ...nouvelles(produits)];
  $('n-collection').innerHTML = l.map(c => `<option value="${h(c.id)}">${h(c.nom)}</option>`).join('') + '<option value="+">Créer une nouvelle collection…</option>';
  $('n-collection').value = choix && l.some(c => c.id === choix) ? choix : 'nouvelle-collection';
  $('n-zone-collection').hidden = true;
}
const montrerPhoto = () => { $('n-apercu').hidden = !photo; if (photo) $('n-apercu').src = photo; };
function ouvrir(p = null) {
  enCours = p; f.reset(); photo = p?.image || '';
  for (const e of f.querySelectorAll('.erreur')) e.textContent = '';
  for (const e of f.querySelectorAll('[aria-invalid]')) e.removeAttribute('aria-invalid');
  $('n-titre').textContent = p ? 'Modifier le produit' : 'Ajouter un produit';
  $('n-envoyer').textContent = p ? 'Enregistrer' : 'Mettre en vente';
  $('n-rayon').innerHTML = rayons.map(r => `<option>${h(r)}</option>`).join('');
  afficherCollections(p?.collection);
  if (p) {
    $('n-nom').value = p.nomModele; $('n-couleur').value = p.couleur; $('n-prix').value = p.prix; $('n-rayon').value = p.categorie; $('n-description').value = p.description;
    const g = 'Unique' in p.tailles ? 'unique' : 'S' in p.tailles ? 'lettres' : 'telephone';
    f.querySelector(`[value=${g}]`).checked = true;
  }
  // Le stock d'un produit déjà en vente se change dans le tableau, pour ne pas écraser une commande en cours.
  $('n-zone-tailles').hidden = Boolean(p);
  afficherStocks(p?.tailles); montrerPhoto();
  $('ajout-produit').showModal();
}

function verifier(v) {
  const e = {};
  if (!photo) e.photo = 'Choisissez une photo du produit.';
  if (v.nomModele.length < 3) e.nom = 'Écrivez le nom du produit.';
  if (v.couleur.length < 2) e.couleur = 'Indiquez la couleur.';
  if (!Number.isInteger(v.prix) || v.prix < 1 || v.prix > 100000) e.prix = 'Indiquez un prix en dirhams, sans virgule.';
  if ($('n-collection').value === '+') {
    if ((v.collectionNom || '').length < 3) e['nom-collection'] = 'Donnez un nom à la collection.';
    else if ([...collections, ...nouvelles(produits)].some(c => identifiant(c.nom) === v.collection || c.id === v.collection)) e['nom-collection'] = 'Cette collection existe déjà : choisissez-la dans la liste.';
  }
  if (!enCours) {
    const n = Object.values(v.tailles);
    if (n.some(x => !Number.isInteger(x) || x < 0)) e.stocks = 'Les quantités doivent être des nombres entiers.';
    else if (!somme(v.tailles)) e.stocks = 'Indiquez au moins un article en stock.';
  }
  return e;
}
function lireFormulaire() {
  const nomModele = $('n-nom').value.trim(), couleur = $('n-couleur').value.trim(), choix = $('n-collection').value;
  const creee = $('n-nom-collection').value.trim(), nom = `${nomModele} ${couleur.charAt(0).toLowerCase()}${couleur.slice(1)}`;
  const existante = nouvelles(produits).find(c => c.id === choix);
  return {
    nomModele, couleur, nom, prix: Number($('n-prix').value), categorie: $('n-rayon').value, description: $('n-description').value.trim(),
    collection: choix === '+' ? identifiant(creee) : choix, collectionNom: choix === '+' ? creee : existante?.nom || '',
    descriptionSEO: `${nom} Dy Rodeo. Livraison partout au Maroc, paiement à la réception.`,
    tailles: Object.fromEntries([...f.querySelectorAll('[data-n-taille]')].map(i => [i.dataset.nTaille, i.value === '' ? 0 : Number(i.value)])),
  };
}

$('n-photo').onchange = async ({ target }) => {
  const fichier = target.files[0]; if (!fichier) return;
  $('e-n-photo').textContent = ''; $('n-envoyer').disabled = true;
  try { photo = await preparer(fichier); } catch (err) { console.error(err); target.value = ''; $('e-n-photo').textContent = 'Cette photo ne s’ouvre pas. Essayez une photo JPG ou PNG.'; }
  $('n-envoyer').disabled = false; montrerPhoto();
};
f.addEventListener('change', ev => {
  if (ev.target.name === 'n-genre') afficherStocks();
  if (ev.target.id === 'n-collection') { const n = ev.target.value === '+'; $('n-zone-collection').hidden = !n; if (n) $('n-nom-collection').focus(); }
});
f.addEventListener('submit', async ev => {
  ev.preventDefault();
  const v = lireFormulaire(), e = verifier(v);
  for (const c of ['photo', 'nom', 'couleur', 'prix', 'nom-collection', 'stocks']) { $(`e-n-${c}`).textContent = e[c] || ''; $(`n-${c}`).setAttribute('aria-invalid', Boolean(e[c])); }
  const premier = Object.keys(e)[0];
  if (premier) { const x = $(`n-${premier}`); (x.matches('input') ? x : x.querySelector('input')).focus(); return; }
  const b = $('n-envoyer'), texte = b.textContent;
  b.disabled = true; b.textContent = 'Enregistrement…'; $('e-n-global').textContent = '';
  try {
    const { tailles, ...reste } = v;
    if (enCours) await base.modifierProduit(enCours.id, { ...reste, image: photo });
    else {
      const id = `${identifiant(v.nom)}-${identifiant(crypto.randomUUID().slice(0, 4))}`;
      await base.ajouterProduit({ ...reste, id, modele: id, ajoute: true, creeLe: new Date().toISOString(), image: photo, tailles, stock: somme(tailles) });
    }
    $('ajout-produit').close();
    $('fait').innerHTML = `${enCours ? 'Modifications enregistrées' : 'En vente'} : ${h(v.nom)}, ${dh(v.prix)}.`;
  } catch (err) {
    console.error(err);
    $('e-n-global').textContent = err.code === 'permission-denied' ? 'Ce compte n’a pas le droit d’ajouter des produits.' : 'Le produit n’a pas été enregistré. Vérifiez la connexion, puis réessayez.';
  }
  b.disabled = false; b.textContent = texte;
});
f.addEventListener('input', ev => {
  const champ = ev.target.closest('#n-stocks') || ev.target, e = $(`e-${champ.id}`);
  if (e?.textContent && champ.id !== 'n-photo') { e.textContent = ''; champ.removeAttribute('aria-invalid'); }
});
$('ajouter-produit').onclick = () => ouvrir();
$('n-fermer').onclick = () => $('ajout-produit').close();

export const suivreProduits = l => { produits = l; };
export const modifier = id => ouvrir(produits.find(p => p.id === id));
export const outils = p => (p.ajoute ? `<br><a href="${h(lienProduit(p))}">Voir</a> · <button type="button" class="lien" data-modifier="${h(p.id)}">Modifier</button> · <button type="button" class="lien" data-retirer="${h(p.id)}">Retirer</button>` : '');
