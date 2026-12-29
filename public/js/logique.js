// Règles de gestion, sans affichage ni base de données.
import { livraison, gestion } from './config.js';

export const STATUTS = ['En attente', 'Confirmée', 'Expédiée', 'Livrée', 'Annulée'];
export const TAILLES = ['S', 'M', 'L', 'XL', 'iPhone 15', 'iPhone 16', 'Galaxy S24', 'Galaxy S25', 'Unique'];
// Une ligne de panier = un produit dans une taille, par exemple « hoodie-etoile-noir|M ».
export const cle = (id, taille) => `${id}|${taille}`;
export const decouper = c => { const [id, taille] = c.split('|'); return { id, taille }; };
export const enTaille = t => (t.length > 2 ? t : `taille ${t}`);
export const libelle = a => (a.taille === 'Unique' ? a.nom : `${a.nom}, ${enTaille(a.taille)}`);
export const somme = o => Object.values(o).reduce((s, n) => s + n, 0);
// Ajoute (signe 1) ou retire (signe -1) des quantités par taille.
export const ajuster = (tailles, q, signe) => ({ ...tailles, ...Object.fromEntries(Object.entries(q).map(([t, n]) => [t, (tailles[t] || 0) + signe * n])) });
export const dh = n => `${Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} DH`;

export function calculer(articles) {
  const sousTotal = articles.reduce((s, a) => s + a.prix * a.quantite, 0);
  const frais = sousTotal === 0 || sousTotal >= livraison.gratuiteDes ? 0 : livraison.frais;
  return { sousTotal, frais, total: sousTotal + frais };
}

// 06 12 34 56 78, 0612345678, +212 612 34 56 78 → +212612345678 (ou null)
export function normaliserTelephone(t) {
  const m = String(t).replace(/[\s.\-()]/g, '').match(/^(?:\+212|00212|0)([5-7]\d{8})$/);
  return m ? `+212${m[1]}` : null;
}

export function valider(c) {
  const er = {};
  if (c.nom.trim().length < 3) er.nom = 'Indiquez votre nom complet.';
  if (!normaliserTelephone(c.telephone)) er.telephone = 'Indiquez un numéro marocain, par exemple 06 12 34 56 78.';
  if (c.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim())) er.email = 'Cette adresse e-mail est incomplète.';
  if (c.ville.trim().length < 2) er.ville = 'Indiquez votre ville.';
  if (c.adresse.trim().length < 8) er.adresse = 'Précisez la rue, le numéro et le quartier.';
  return er;
}

export function numeroCommande(d = new Date()) {
  const alea = crypto.getRandomValues(new Uint8Array(6));
  const lettres = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const jour = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `DY-${jour}-${[...alea].map(x => lettres[x % 32]).join('')}`;
}

const heureMaroc = d => Number(new Intl.DateTimeFormat('fr-FR', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Africa/Casablanca' }).formatToParts(d).find(p => p.type === 'hour').value);

// Raisons de vérifier une commande avant de l'expédier.
export function anomalies(c, toutes, produits) {
  if (c.verifiee || c.statut !== 'En attente') return [];
  const r = [];
  if (c.total >= gestion.montantEleve) r.push('montant élevé');
  const h = heureMaroc(c.date);
  const nuit = h >= gestion.nuitDebut || h < gestion.nuitFin;
  if (nuit && !toutes.some(x => x.numero !== c.numero && x.telephone === c.telephone && x.date < c.date)) r.push('nouveau client, la nuit');
  const attendu = calculer(c.articles).total;
  const prixFaux = c.articles.some(a => { const p = produits.find(x => x.id === a.id); return p && p.prix !== a.prix; });
  if (Math.abs(attendu - c.total) > 0.01 || prixFaux) r.push('prix différent du catalogue');
  return r;
}

export function indicateurs(commandes) {
  const valides = commandes.filter(c => c.statut !== 'Annulée');
  const expediees = valides.filter(c => c.dateExpedition);
  const ca = valides.reduce((s, c) => s + c.total, 0);
  return {
    aTraiter: valides.filter(c => c.statut === 'En attente' || c.statut === 'Confirmée').length,
    ventes: ca,
    panierMoyen: valides.length ? ca / valides.length : null,
    delaiHeures: expediees.length ? expediees.reduce((s, c) => s + (c.dateExpedition - c.date) / 36e5, 0) / expediees.length : null,
  };
}
