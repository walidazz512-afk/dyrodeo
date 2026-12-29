// Présent sur toutes les pages : panier, stock et prix en direct, filtres.
import base, { demo } from './donnees.js';
import { catalogue, livraison, gestion } from './config.js';
import { calculer, dh, cle, decouper, libelle } from './logique.js';
import { afficherAjouts } from './ajouts.js';

const $ = id => document.getElementById(id);
const { racine, suffixe } = document.documentElement.dataset;
export const lienPage = n => `${racine}${n}${suffixe}`;
// Petite photo d'un article, dans le panier et dans la discussion.
export const photo = x => `<img src="${x.ajoute ? h(x.image) : `${racine}img/${x.id}-480.webp`}" alt="" width="80" height="100">`;
export const h = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

const CLE = 'dyrodeo-panier-tailles';
let enMemoire = {};
export let produits = catalogue;
let charge = false;   // vrai dès que la base a répondu
const connu = l => { const { id, taille } = decouper(l), p = produits.find(x => x.id === id) || catalogue.find(x => x.id === id); return p ? taille in p.tailles : !charge; };
export function lirePanier() {
  let p = enMemoire;
  try { p = JSON.parse(localStorage.getItem(CLE)) || {}; } catch { /* stockage indisponible */ }
  return Object.fromEntries(Object.entries(p).filter(([l, q]) => connu(l) && Number.isInteger(q) && q > 0));
}
export function ecrirePanier(p) {
  enMemoire = p;
  try { localStorage.setItem(CLE, JSON.stringify(p)); } catch { /* reste en mémoire */ }
  afficherPanier();
  dispatchEvent(new Event('panier'));
}
export const lignes = () => Object.entries(lirePanier()).map(([ligne, quantite]) => {
  const { id, taille } = decouper(ligne), p = produits.find(x => x.id === id);
  return { ...(p || catalogue.find(x => x.id === id)), ligne, taille, stock: p?.tailles[taille] ?? 0, quantite };
}).filter(x => x.id);

function annoncer(t) { const a = $('annonce'); a.textContent = t; a.classList.add('visible'); clearTimeout(annoncer.t); annoncer.t = setTimeout(() => a.classList.remove('visible'), 2600); }

function changer(ligne, quantite) {
  const { id, taille } = decouper(ligne), panier = lirePanier();
  const q = Math.min(quantite, produits.find(x => x.id === id)?.tailles[taille] ?? 0, 20);
  if (q > 0) panier[ligne] = q; else delete panier[ligne];
  ecrirePanier(panier);
  return q;
}

function afficherPanier() {
  const l = lignes();
  $('compteur').textContent = l.reduce((s, x) => s + x.quantite, 0);
  if (!l.length) { $('panier-contenu').innerHTML = '<p>Il est vide pour l’instant. Ajoutez un produit du catalogue pour commencer.</p>'; return; }
  const t = calculer(l), reste = livraison.gratuiteDes - t.sousTotal;
  $('panier-contenu').innerHTML = `<ul class="lignes">${l.map(x => `<li>
    ${photo(x)}
    <div><p>${h(libelle(x))}</p><p class="format">${dh(x.prix)}${x.stock < x.quantite ? ` · <strong class="alerte">${x.stock > 0 ? `${x.stock} en stock` : 'épuisé'}</strong>` : ''}</p>
    <div class="pas"><button type="button" data-moins="${x.ligne}" aria-label="Retirer un ${h(libelle(x))}">−</button><span>${x.quantite}</span><button type="button" data-plus="${x.ligne}" aria-label="Ajouter un ${h(libelle(x))}" ${x.quantite >= x.stock ? 'disabled' : ''}>+</button></div></div>
    <p class="prix">${dh(x.prix * x.quantite)}</p></li>`).join('')}</ul>
    <dl class="totaux"><div><dt>Livraison</dt><dd>${t.frais ? dh(t.frais) : 'Offerte'}</dd></div><div class="somme"><dt>Total</dt><dd>${dh(t.total)}</dd></div></dl>
    ${reste > 0 ? `<p class="format">Plus que ${dh(reste)} pour la livraison offerte.</p>` : ''}
    <a class="bouton large" href="${lienPage('commande')}">Commander</a>`;
}

function afficherProduits() {
  for (const el of document.querySelectorAll('[data-produit]')) {
    const p = produits.find(x => x.id === el.dataset.produit), stock = p?.stock ?? 0;
    if (p) { el.querySelector('[data-champ=prix]').textContent = dh(p.prix); if (el.dataset.prix) el.dataset.prix = p.prix; }
    const etat = el.querySelector('[data-champ=etat]');
    etat.textContent = stock <= 0 ? 'Épuisé' : stock < gestion.seuilStock ? `Plus que ${stock} en stock` : '';
    etat.className = `etat${stock <= 0 ? ' vide' : stock < gestion.seuilStock ? ' bas' : ''}`;
    const ajout = el.querySelector('[data-ajouter]');
    if (ajout) ajout.disabled = stock <= 0;
    if (el.matches('.fiche')) {
      const s = document.querySelector('script[type="application/ld+json"]'), d = JSON.parse(s.textContent);
      if (p) d.offers.price = p.prix.toFixed(2);
      d.offers.availability = `https://schema.org/${stock > 0 ? 'InStock' : 'OutOfStock'}`;
      s.textContent = JSON.stringify(d);
      for (const r of el.querySelectorAll('[name=taille]')) {
        const n = p?.tailles[r.value] ?? 0;
        r.disabled = n <= 0; if (n <= 0) r.checked = false;
        r.parentElement.title = n <= 0 ? 'Épuisé dans cette taille' : `${n} en stock`;
      }
      etatTaille();
    }
  }
}

// Sur une fiche : stock restant dans la taille choisie.
const tailleChoisie = () => (document.querySelector('.tailles') ? document.querySelector('[name=taille]:checked')?.value : 'Unique');
function etatTaille() {
  const f = document.querySelector('.fiche'), t = tailleChoisie(), p = produits.find(x => x.id === f.dataset.produit);
  if (!t || t === 'Unique' || !p) return;
  const n = p.tailles[t], pour = t.length > 2 ? `pour ${t}` : `en taille ${t}`, etat = f.querySelector('[data-champ=etat]');
  etat.textContent = n < gestion.seuilStock ? `Plus que ${n} ${pour}` : `En stock ${pour}`;
  etat.className = `etat${n < gestion.seuilStock ? ' bas' : ''}`;
}
// Pastille d'une carte : photo, lien et stock passent à la couleur choisie.
function changerCouleur(b) {
  const carte = b.closest('.carte'), id = b.dataset.couleur, avant = carte.dataset.produit;
  for (const x of carte.querySelectorAll('[data-couleur]')) x.setAttribute('aria-pressed', x === b);
  for (const i of carte.querySelectorAll('img')) { i.srcset = i.srcset.replaceAll(`${avant}-`, `${id}-`); i.src = i.src.replace(`${avant}-`, `${id}-`); }
  for (const a of carte.querySelectorAll('a')) a.href = lienPage(`produits/${id}`);
  const ajout = carte.querySelector('[data-ajouter]');
  if (ajout) ajout.dataset.ajouter = id;
  carte.querySelector('[data-champ=couleur]').textContent = b.title;
  carte.dataset.produit = id;
  afficherProduits();
}
function filtrer(b) {
  for (const x of document.querySelectorAll('[data-filtre]')) x.setAttribute('aria-pressed', x === b);
  for (const c of document.querySelectorAll('#grille .carte')) c.hidden = Boolean(b.dataset.filtre) && c.dataset.categorie !== b.dataset.filtre;
}
// Un lien du menu (#hoodies, #bas…) ouvre la collection déjà filtrée.
function suivreAncre() {
  const b = document.querySelector(`[data-ancre="${CSS.escape(location.hash.slice(1))}"]`);
  if (b) { filtrer(b); $('collection').scrollIntoView(); }
}
addEventListener('hashchange', suivreAncre);
suivreAncre();
document.addEventListener('change', ev => { if (ev.target.name !== 'taille') return; $('e-taille').textContent = ''; etatTaille(); });

document.addEventListener('click', ev => {
  const b = ev.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.ajouter) {
    const fiche = b.closest('.fiche'), taille = fiche ? tailleChoisie() : 'Unique';
    if (!taille) { $('e-taille').textContent = document.querySelector('.tailles.longues') ? 'Choisissez votre modèle de téléphone.' : 'Choisissez une taille.'; document.querySelector('[name=taille]:not(:disabled)')?.focus(); return; }
    const ligne = cle(d.ajouter, taille), voulu = fiche ? Math.max(1, Math.floor(Number($('quantite').value)) || 1) : 1;
    const avant = lirePanier()[ligne] || 0, apres = changer(ligne, avant + voulu);
    annoncer(apres === avant ? 'Tout le stock disponible est déjà dans votre panier.' : `${apres - avant} × ${libelle({ nom: produits.find(p => p.id === d.ajouter).nom, taille })} : ajouté au panier.`);
  } else if (d.plus || d.moins) {
    const id = d.plus || d.moins; changer(id, lirePanier()[id] + (d.plus ? 1 : -1));
    (document.querySelector(`#panier [data-${d.plus ? 'plus' : 'moins'}="${id}"]:not(:disabled)`) || $('fermer-panier')).focus();
  } else if (d.couleur) {
    changerCouleur(b);
  } else if ('filtre' in d) {
    filtrer(b);
  }
});
$('ouvrir-panier').onclick = () => $('panier').showModal();
$('fermer-panier').onclick = () => $('panier').close();
$('panier').onclick = ev => { if (ev.target === $('panier')) $('panier').close(); };
if ($('tri')) {
  const fixes = [...document.querySelectorAll('#grille .carte')];
  $('tri').onchange = trier;
  trier.ordre = () => [...document.querySelectorAll('#grille [data-ajout]')].sort((a, b) => a.dataset.rang - b.dataset.rang).concat(fixes);
}
function trier() {
  const v = $('tri').value, ordre = trier.ordre();
  $('grille').append(...(v ? [...ordre].sort((a, b) => (a.dataset.prix - b.dataset.prix) * (v === 'croissant' ? 1 : -1)) : ordre));
}
// Les cartes ajoutées suivent le filtre et le tri déjà choisis.
function placerAjouts() {
  if (!afficherAjouts(produits) || !$('tri')) return;
  document.querySelectorAll('#grille [data-ajout]').forEach((c, i) => { c.dataset.rang = i; });
  filtrer(document.querySelector('[data-filtre][aria-pressed=true]'));
  if ($('tri').value) trier();
}
$('avis-demo').hidden = !demo;
afficherPanier();
base.ecouterProduits(l => { if (!l.length) return; produits = l; charge = true; placerAjouts(); afficherProduits(); afficherPanier(); dispatchEvent(new Event('panier')); }, err => { console.error(err); afficherProduits(); });
