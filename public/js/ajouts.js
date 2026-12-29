// Produits créés par le gérant : ils n'ont pas de page fabriquée à l'avance, tout s'affiche ici.
import { collections, livraison } from './config.js';
import { TAILLES, dh } from './logique.js';

const { racine, suffixe } = document.documentElement.dataset;
const h = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const lienPage = n => `${racine}${n}${suffixe}`;
const parametre = n => new URLSearchParams(location.search).get(n);

export const lienProduit = p => (p.ajoute ? `${lienPage('article')}?id=${encodeURIComponent(p.id)}` : lienPage(`produits/${p.id}`));
export const nomCollection = p => p.collectionNom || collections.find(c => c.id === p.collection)?.nom || 'Boutique';
export const lienCollection = p => (p.collectionNom ? `${lienPage('selection')}?c=${encodeURIComponent(p.collection)}` : lienPage(p.collection));
// Collections créées par le gérant, dans l'ordre alphabétique.
export const nouvelles = produits => [...new Map(produits.filter(p => p.ajoute && p.collectionNom).map(p => [p.collection, { id: p.collection, nom: p.collectionNom }])).values()].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));

const unique = p => 'Unique' in p.tailles;
const telephone = p => Object.keys(p.tailles).some(t => t.length > 2 && t !== 'Unique');

const carte = p => `<li class="carte" data-ajout data-produit="${h(p.id)}" data-categorie="${h(p.categorie)}" data-prix="${Number(p.prix)}">
  <a class="carte-photo" href="${h(lienProduit(p))}" tabindex="-1" aria-hidden="true"><img src="${h(p.image)}" alt="" width="720" height="900"></a>
  <div class="carte-ligne"><h3><a href="${h(lienProduit(p))}">${h(p.nomModele)}</a></h3><p class="prix" data-champ="prix">${dh(p.prix)}</p></div>
  <p class="format"><span>${h(p.couleur)}</span></p>
  <p class="etat" data-champ="etat"></p>
  ${unique(p) ? `<button type="button" class="ajouter" data-ajouter="${h(p.id)}">Ajouter au panier</button>` : `<a class="ajouter" href="${h(lienProduit(p))}">${telephone(p) ? 'Choisir le modèle' : 'Choisir la taille'}</a>`}
</li>`;

const fiche = p => `<article class="fiche une-photo" data-produit="${h(p.id)}">
  <div class="galerie"><img src="${h(p.image)}" alt="${h(p.nom)}" width="720" height="900"></div>
  <div class="fiche-texte">
    <nav aria-label="Fil d’Ariane" class="ariane"><a href="${h(lienCollection(p))}">${h(nomCollection(p))}</a> / ${h(p.categorie)}</nav>
    <h1>${h(p.nomModele)}</h1>
    <p class="prix" data-champ="prix">${dh(p.prix)}</p>
    <p class="couleur-nom">Couleur : <strong>${h(p.couleur)}</strong></p>
    ${unique(p) ? '' : `<fieldset class="tailles${telephone(p) ? ' longues' : ''}"><legend>${telephone(p) ? 'Modèle de téléphone' : 'Taille'}</legend>${TAILLES.filter(t => t in p.tailles).map(t => `<label><input type="radio" name="taille" value="${t}"><span>${t}</span></label>`).join('')}</fieldset>
    <p class="erreur" id="e-taille" role="alert"></p>`}
    <p class="etat" data-champ="etat"></p>
    <div class="achat"><label for="quantite" class="cache">Quantité</label><input id="quantite" type="number" inputmode="numeric" min="1" max="20" value="1"><button type="button" class="bouton" data-ajouter="${h(p.id)}">Ajouter au panier</button></div>
    ${p.description ? `<details open><summary>Description</summary><p class="message">${h(p.description)}</p></details>` : ''}
    <details><summary>Livraison et paiement</summary><p>Livraison sous ${h(livraison.delai)}, partout au Maroc. ${livraison.frais} DH, offerts dès ${livraison.gratuiteDes} DH d’achat. Vous payez en espèces à la réception.</p></details>
  </div>
</article>`;

// Titre, description et données structurées, pour Google et les partages.
function referencer(p) {
  document.title = `${p.nom} | Dy Rodeo`;
  document.querySelector('meta[name=description]').content = p.descriptionSEO;
  const url = `${location.origin}${location.pathname}?id=${encodeURIComponent(p.id)}`;
  document.head.insertAdjacentHTML('beforeend', `<link rel="canonical" href="${h(url)}">`);
  const s = document.createElement('script');
  s.type = 'application/ld+json';
  s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Product', name: p.nom, description: p.descriptionSEO, sku: p.id, category: p.categorie, color: p.couleur, brand: { '@type': 'Brand', name: 'Dy Rodeo' },
    offers: { '@type': 'Offer', url, priceCurrency: 'MAD', price: Number(p.prix).toFixed(2), availability: `https://schema.org/${p.stock > 0 ? 'InStock' : 'OutOfStock'}`, itemCondition: 'https://schema.org/NewCondition' } });
  document.head.append(s);
}
const cacherDeGoogle = () => { if (!document.querySelector('meta[name=robots]')) document.head.insertAdjacentHTML('beforeend', '<meta name="robots" content="noindex">'); };
const absent = texte => { cacherDeGoogle(); return `<div class="cadre texte"><h1>${texte}</h1><p>Il a peut-être été retiré de la boutique.</p><a class="bouton" href="${suffixe ? `${racine}index.html` : '/'}">Revenir à l’accueil</a></div>`; };

const dessine = {};
const siChange = (zone, cle, f) => { if (dessine[zone] === cle) return false; dessine[zone] = cle; f(); return true; };
const signature = l => JSON.stringify(l.map(p => [p.id, p.nomModele, p.couleur, p.categorie, p.description, p.image.length, p.image.slice(-24), Object.keys(p.tailles).sort()]));

// Appelé à chaque changement en base. Renvoie vrai si la grille a changé.
export function afficherAjouts(produits) {
  const ajouts = produits.filter(p => p.ajoute).sort((a, b) => String(b.creeLe).localeCompare(String(a.creeLe)));
  const extra = nouvelles(produits), courante = parametre('c');
  siChange('menu', JSON.stringify(extra), () => {
    document.querySelectorAll('[data-lien-ajout]').forEach(x => x.remove());
    const ici = document.getElementById('zone-selection') && courante;
    const lien = c => `<a data-lien-ajout href="${h(`${lienPage('selection')}?c=${encodeURIComponent(c.id)}`)}"${ici === c.id ? ' aria-current="page"' : ''}>${h(c.nom)}</a>`;
    document.querySelector('.entete nav').insertAdjacentHTML('beforeend', extra.map(lien).join(''));
    document.getElementById('pied-collections').insertAdjacentHTML('beforeend', extra.map(c => `<li data-lien-ajout>${lien(c).replace('data-lien-ajout ', '')}</li>`).join(''));
  });

  const zoneFiche = document.getElementById('zone-article');
  if (zoneFiche) {
    const p = ajouts.find(x => x.id === parametre('id'));
    siChange('fiche', p ? signature([p]) : 'absent', () => {
      zoneFiche.innerHTML = p ? fiche(p) : absent('Cet article n’est plus en vente');
      if (p && !document.querySelector('script[type="application/ld+json"]')) referencer(p);
    });
  }

  const zoneSelection = document.getElementById('zone-selection');
  let grille = document.getElementById('grille'), ici = null;
  if (zoneSelection) {
    const c = extra.find(x => x.id === courante);
    siChange('selection', c?.nom || 'absent', () => {
      if (c) document.title = `${c.nom} | Dy Rodeo`;
      zoneSelection.innerHTML = c ? `<section class="collection" id="collection"><h1>${h(c.nom)}</h1><p class="chapeau"></p><ul class="grille" id="grille"></ul></section>` : absent('Cette collection n’existe plus');
      delete dessine.grille;
    });
    grille = document.getElementById('grille'); ici = c?.id;
  } else if (grille) ici = grille.dataset.collection;
  if (!grille || !ici) return false;
  const l = ajouts.filter(p => p.collection === ici);
  return siChange('grille', signature(l), () => {
    grille.querySelectorAll('[data-ajout]').forEach(x => x.remove());
    grille.insertAdjacentHTML('afterbegin', l.map(carte).join(''));
    // Un rayon absent des filtres de la collection est ajouté à la fin.
    const filtres = document.querySelector('.filtres');
    if (filtres) for (const r of new Set(l.map(p => p.categorie))) if (![...filtres.querySelectorAll('[data-filtre]')].some(b => b.dataset.filtre === r)) filtres.insertAdjacentHTML('beforeend', `<button type="button" data-filtre="${h(r)}" aria-pressed="false">${h(r)}</button>`);
  });
}
