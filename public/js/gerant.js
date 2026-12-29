import base, { demo } from './donnees.js';
import { gestion } from './config.js';
import { STATUTS, TAILLES, dh, anomalies, indicateurs, libelle, jourMaroc, bornes, lienWhatsapp, detailCommande } from './logique.js';
import { h } from './boutique.js';
import { suivreProduits, modifier, outils } from './ajouter.js';

const $ = id => document.getElementById(id);
const quand = d => d.toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Casablanca' });
const jourLong = d => { const t = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Casablanca' }); return t.charAt(0).toUpperCase() + t.slice(1); };
const PAS = { commandes: 300, messages: 100 };
let commandes = [], produits = [], messages = [], ecoute = false;
const limite = { ...PAS }, arreter = {};

const echec = err => { console.error(err); $('e-gerant').textContent = err.code === 'permission-denied' ? 'Accès refusé par Firestore : vérifiez que l’UID de ce compte figure bien dans les règles de sécurité.' : 'L’action n’a pas abouti. Vérifiez la connexion, puis réessayez.'; };
const agir = async f => { $('e-gerant').textContent = ''; try { return await f(); } catch (err) { echec(err); } };

function afficher() {
  const i = indicateurs(commandes);
  const bas = produits.filter(p => p.stock < gestion.seuilStock).length;
  $('chiffres').innerHTML = [
    ['Commandes à traiter', i.aTraiter], ['Messages à traiter', messages.filter(m => !m.traite).length], ['Stocks sous le seuil', bas, bas > 0], ['Panier moyen', i.panierMoyen === null ? '–' : dh(Math.round(i.panierMoyen))],
    ['Délai moyen d’expédition', i.delaiHeures === null ? '–' : `${Math.round(i.delaiHeures)} h`], ['Ventes', dh(i.ventes)],
  ].map(([a, b, rouge]) => `<div${rouge ? ' class="rouge"' : ''}><dt>${a}</dt><dd>${b}</dd></div>`).join('');

  afficherCommandes(); afficherMessages();
  if (!$('stock').contains(document.activeElement)) afficherStock();
}
const plusAncien = (quoi, texte) => (quoi.length >= limite[quoi === commandes ? 'commandes' : 'messages'] ? `<p class="suite"><button type="button" class="second" data-suite="${quoi === commandes ? 'commandes' : 'messages'}">${texte}</button></p>` : '');

// Historique : les commandes sont rangées par jour, de la plus récente à la plus ancienne.
function afficherCommandes() {
  const f = $('filtre-statut').value, periode = $('filtre-periode').value, libre = periode === 'dates';
  $('dates').hidden = !libre;
  const [debut, fin] = libre ? [$('date-debut').value, $('date-fin').value] : bornes(periode);
  const l = commandes.map(c => ({ ...c, jour: jourMaroc(c.date), motifs: anomalies(c, commandes, produits) }))
    .filter(c => (!f || (f === 'verifier' ? c.motifs.length : c.statut === f)) && (!debut || c.jour >= debut) && (!fin || c.jour <= fin));
  const valides = l.filter(c => c.statut !== 'Annulée');
  $('bilan').textContent = l.length ? `${l.length} commande${l.length > 1 ? 's' : ''}, ${dh(valides.reduce((s, c) => s + c.total, 0))} de ventes${valides.length < l.length ? ' (sans les annulées)' : ''}` : '';
  const ligne = c => `<tr${c.motifs.length ? ' class="verifier"' : ''}>
    <td data-l="Commande"><strong>${h(c.numero)}</strong><br>${quand(c.date)}</td>
    <td data-l="Client">${h(c.client)}<br><a href="tel:${h(c.telephone)}">${h(c.telephone)}</a><br>${h(c.adresse)}, ${h(c.ville)}</td>
    <td data-l="Articles">${c.articles.map(a => `${Number(a.quantite)} × ${h(libelle(a))}`).join('<br>')}</td>
    <td data-l="Total" class="nombre">${dh(c.total)}</td>
    <td data-l="Statut">${c.motifs.length ? `<p class="motif">À vérifier : ${c.motifs.join(', ')}</p><button type="button" class="second" data-verifiee="${h(c.numero)}">Marquer vérifiée</button>` : ''}
      <select data-statut="${h(c.numero)}" aria-label="Statut de ${h(c.numero)}" ${c.statut === 'Annulée' ? 'disabled' : ''}>${STATUTS.map(s => `<option${s === c.statut ? ' selected' : ''}>${s}</option>`).join('')}</select>
      ${c.statut === 'En attente' ? `<p class="demander"><a target="_blank" rel="noopener" href="${h(lienWhatsapp(c.telephone, `Bonjour ${c.client}, ici Dy Rodeo. Nous avons bien reçu votre commande ${c.numero} :\n${detailCommande(c)}\n\nÊtes-vous sûr de vouloir cette commande ? Répondez OUI pour la confirmer ou NON pour l’annuler.`))}">Demander la confirmation sur WhatsApp</a></p>` : ''}</td></tr>`;
  const jours = [...new Set(l.map(c => c.jour))];
  $('commandes').innerHTML = (l.length ? `<table class="tableau"><thead><tr><th>Commande</th><th>Client</th><th>Articles</th><th>Total</th><th>Statut</th></tr></thead>${jours.map(j => { const g = l.filter(c => c.jour === j); return `<tbody><tr class="jour"><th colspan="5" scope="rowgroup">${jourLong(g[0].date)}</th></tr>${g.map(ligne).join('')}</tbody>`; }).join('')}</table>`
    : `<p>${commandes.length ? 'Aucune commande dans cette sélection.' : 'Aucune commande pour l’instant. Elles apparaîtront ici dès leur enregistrement.'}</p>`) + plusAncien(commandes, 'Charger les commandes plus anciennes');
}

function afficherMessages() {
  const tableau = l => `<table class="tableau"><thead><tr><th>Date</th><th>Client</th><th>Message</th><th>Réponse</th></tr></thead><tbody>${l.map(m => `<tr${m.traite ? '' : ' class="verifier"'}>
    <td data-l="Date">${quand(m.date)}</td>
    <td data-l="Client">${h(m.nom)}<br><a href="tel:${h(m.telephone)}">${h(m.telephone)}</a></td>
    <td data-l="Message" class="message">${h(m.message)}</td>
    <td data-l="Réponse"><a href="https://wa.me/${h(m.telephone.replace(/\D/g, ''))}?text=${encodeURIComponent(`Bonjour ${m.nom}, ici Dy Rodeo. `)}" target="_blank" rel="noopener">Répondre sur WhatsApp</a><br>${m.traite ? `Traité${m.traiteLe ? ` le ${quand(m.traiteLe)}` : ''}<br><button type="button" class="lien" data-rouvrir="${h(m.id)}">Remettre à traiter</button>` : `<button type="button" class="second" data-traite="${h(m.id)}">Marquer traité</button>`}</td></tr>`).join('')}</tbody></table>`;
  const attente = messages.filter(m => !m.traite), traites = messages.filter(m => m.traite);
  $('messages').innerHTML = `<h3>À traiter (${attente.length})</h3>${attente.length ? tableau(attente) : '<p>Aucun message en attente. Ceux que les clients laissent dans la discussion arrivent ici.</p>'}
    <h3>Déjà traités (${traites.length})</h3>${traites.length ? tableau(traites) : '<p>Les messages que vous marquez « traité » restent visibles ici.</p>'}${plusAncien(messages, 'Charger les messages plus anciens')}`;
}
function afficherStock() {
  $('stock').innerHTML = produits.length ? `<table class="tableau etroit"><thead><tr><th>Produit</th><th>Prix</th><th>Total</th><th>Stock par taille</th></tr></thead><tbody>${[...produits].sort((a, b) => a.stock - b.stock).map(p => `<tr${p.stock < gestion.seuilStock ? ' class="verifier"' : ''}>
    <td data-l="Produit">${h(p.nom)}${p.stock < gestion.seuilStock ? `<br><span class="motif">${p.stock > 0 ? 'À réapprovisionner' : 'Épuisé'}</span>` : ''}${outils(p)}</td><td data-l="Prix" class="nombre">${dh(p.prix)}</td>
    <td data-l="Total" class="nombre">${Number(p.stock)}</td>
    <td data-l="Par taille"><div class="niveaux">${TAILLES.filter(t => t in p.tailles).map(t => `<label${p.tailles[t] === 0 ? ' class="motif"' : ''}>${t}<input type="number" min="0" step="1" value="${Number(p.tailles[t])}" data-stock="${h(p.id)}" data-taille="${t}" aria-label="Stock de ${h(p.nom)}, taille ${t}"></label>`).join('')}</div></td></tr>`).join('')}</tbody></table>`
    : '<p>La base est vide. Cliquez sur « Synchroniser le catalogue » pour y envoyer les produits.</p>';
}

$('tableau').addEventListener('change', ev => {
  const { statut, stock, taille } = ev.target.dataset;
  if (statut) agir(() => base.changerStatut(statut, ev.target.value)).then(afficher);
  else if (stock) {
    const v = Number(ev.target.value);
    if (ev.target.value === '' || !Number.isInteger(v) || v < 0) { $('e-gerant').textContent = 'Le stock doit être un nombre entier positif.'; ev.target.value = produits.find(p => p.id === stock).tailles[taille]; return; }
    agir(() => base.changerStock(stock, taille, v));
  } else if (['filtre-statut', 'filtre-periode', 'date-debut', 'date-fin'].includes(ev.target.id)) afficherCommandes();
});
$('stock').addEventListener('focusout', () => setTimeout(() => { if (!$('stock').contains(document.activeElement)) afficherStock(); }));
$('tableau').addEventListener('click', ev => {
  const d = ev.target.dataset || {};
  if (d.verifiee) agir(() => base.marquerVerifiee(d.verifiee));
  else if (d.traite) agir(() => base.marquerTraite(d.traite));
  else if (d.rouvrir) agir(() => base.marquerTraite(d.rouvrir, false));
  else if (d.modifier) modifier(d.modifier);
  else if (d.retirer) {
    const p = produits.find(x => x.id === d.retirer);
    if (confirm(`Retirer « ${p.nom} » de la boutique ? Sa fiche et son stock seront supprimés. Les commandes déjà passées restent dans l’historique.`)) agir(() => base.retirerProduit(p.id));
  } else if (d.suite) { limite[d.suite] += PAS[d.suite]; suivre[d.suite](); }
});
// On coupe l'ancienne écoute avant d'en ouvrir une plus longue.
const suivre = {
  commandes() { arreter.commandes?.(); arreter.commandes = base.ecouterCommandes(l => { commandes = l; afficher(); }, echec, limite.commandes); },
  messages() { arreter.messages?.(); arreter.messages = base.ecouterMessages(l => { messages = l; afficher(); }, echec, limite.messages); },
};
$('synchro').onclick = async ({ target: b }) => { b.disabled = true; const n = await agir(() => base.synchroniser()); b.disabled = false; if (n !== undefined) b.textContent = n > 0 ? `${n} produits ajoutés` : 'Catalogue à jour'; };
if (demo) { $('exemples').hidden = false; $('exemples').onclick = ({ target: b }) => { b.disabled = true; agir(() => base.exemples()); }; }
else { $('sortir').hidden = false; $('sortir').onclick = () => base.deconnecter().then(() => location.reload()); }

$('connexion').addEventListener('submit', async ev => {
  ev.preventDefault(); $('e-connexion').textContent = '';
  try { await base.connecter($('g-email').value, $('g-passe').value); }
  catch (err) { console.error(err); $('e-connexion').textContent = err.code === 'auth/network-request-failed' ? 'Connexion internet indisponible. Réessayez.' : 'E-mail ou mot de passe incorrect.'; }
});
base.session(u => {
  $('connexion').hidden = Boolean(u); $('tableau').hidden = !u;
  if (!u || ecoute) return;
  ecoute = true;
  base.ecouterProduits(l => { produits = l; suivreProduits(l); afficher(); }, echec);
  suivre.messages(); suivre.commandes();
});
