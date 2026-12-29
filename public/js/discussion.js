// Fenêtre de discussion du service client, présente sur les pages de la boutique.
import base, { demo } from './donnees.js';
import { assistant, whatsapp } from './config.js';
import { dh, normaliserTelephone } from './logique.js';
import { produits, lienPage, photo, h } from './boutique.js';
import { lienProduit } from './ajouts.js';
import { repondre, disponibilite } from './assistant.js';

const CLE = 'dyrodeo-discussion-2';
let etat = { messages: [], courant: null };
try { etat = JSON.parse(sessionStorage.getItem(CLE)) || etat; } catch { /* stockage indisponible */ }
const accueil = document.querySelector('.entete .marque').getAttribute('href');
const garder = () => { etat.messages = etat.messages.slice(-40); try { sessionStorage.setItem(CLE, JSON.stringify(etat)); } catch { /* reste en mémoire */ } };
const lien = page => { const [n, a] = page.split('#'); return (n === 'index' ? accueil : lienPage(n)) + (a ? `#${a}` : ''); };

document.body.insertAdjacentHTML('beforeend', `<button type="button" class="aide-bouton" id="discuter" aria-haspopup="dialog" aria-expanded="false" aria-controls="aide"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 4h16v12H10l-5 4v-4H4z"/></svg><span>Une question ?</span></button>
<dialog class="discussion" id="aide" aria-labelledby="titre-aide">
  <div class="discussion-tete"><div><h2 id="titre-aide">Service client</h2><p>Assistant automatique</p></div><button type="button" class="lien" id="fermer-aide">Fermer</button></div>
  <div class="fil" id="fil" role="log" tabindex="0" aria-label="Discussion"></div>
  <form class="saisie" id="saisie"><label for="question" class="cache">Votre question</label><input id="question" autocomplete="off" maxlength="300" placeholder="Écrivez votre question"><button type="submit" class="bouton">Envoyer</button></form>
</dialog>`);
const $ = id => document.getElementById(id), fil = $('fil'), aide = $('aide');

const adresseWhatsapp = () => { const q = etat.messages.filter(m => m.moi).at(-1)?.texte; return `https://wa.me/${whatsapp}?text=${encodeURIComponent(q ? `Bonjour Dy Rodeo, ${q}` : 'Bonjour Dy Rodeo, ')}`; };
function bulle(m, dernier) {
  const fiches = (m.ids || []).map(id => produits.find(p => p.id === id)).filter(Boolean);
  return `<div class="bulle${m.moi ? ' moi' : ''}"><p>${h(m.texte)}</p></div>
  ${fiches.length ? `<ul class="trouves">${fiches.map(p => `<li><a href="${h(lienProduit(p))}">${photo(p)}<span><strong>${h(p.nom)}</strong><span>${dh(p.prix)}</span><span>${h(disponibilite(p))}</span></span></a></li>`).join('')}</ul>` : ''}
  ${m.liens?.length ? `<p class="renvois">${m.liens.map(([t, page]) => `<a href="${lien(page)}">${h(t)}</a>`).join('')}</p>` : ''}
  ${dernier && m.humain ? `<div class="choix-aide">${whatsapp ? `<a class="second plein" href="${h(adresseWhatsapp())}" target="_blank" rel="noopener">Ouvrir WhatsApp</a>` : ''}<button type="button" class="second" data-laisser>Laisser un message</button></div>` : ''}
  ${dernier && m.choix?.length ? `<div class="choix-aide">${m.choix.map(c => `<button type="button" class="second" data-question="${h(c)}">${h(c)}</button>`).join('')}</div>` : ''}`;
}
const afficher = () => { fil.innerHTML = etat.messages.map((m, i) => bulle(m, i === etat.messages.length - 1)).join(''); fil.scrollTop = fil.scrollHeight; };
const ajouter = (...m) => { etat.messages.push(...m); garder(); afficher(); };

// En démonstration, les commandes sont dans ce navigateur : on peut en donner le statut.
function suivre(q) {
  const numero = q.toUpperCase().match(/DY-\d{8}-[A-Z0-9]{6}/)?.[0];
  if (!demo || !numero) return null;
  let c; base.ecouterCommandes(l => { c ??= l.find(x => x.numero === numero) || null; });
  if (!c) return { texte: `Je ne trouve pas la commande ${numero}. Vérifiez le numéro. En démonstration, une commande n’est visible que dans le navigateur où elle a été passée.`, ids: [], humain: true };
  const suite = { 'En attente': 'Le gérant doit encore la confirmer.', 'Confirmée': 'Elle est en préparation.', 'Expédiée': 'Elle est en route.', 'Livrée': 'Elle est arrivée.', 'Annulée': 'Elle ne sera pas livrée.' }[c.statut];
  return { texte: `Commande ${numero} : ${c.statut.toLowerCase()}. ${suite} Total : ${dh(c.total)}.`, ids: [] };
}
function demander(texte) {
  const q = texte.trim();
  if (!q) return;
  const page = document.querySelector('.fiche')?.dataset.produit;
  // En arrivant sur une nouvelle fiche, on parle de cet article.
  if (page && page !== etat.page) { etat.page = page; etat.courant = page; }
  const r = suivre(q) || repondre(q, produits, etat.courant);
  if (r.ids.length === 1) etat.courant = r.ids[0];
  else if (r.ids.length) etat.courant = null;
  ajouter({ moi: true, texte: q }, r);
}

function formulaire() {
  const q = etat.messages.filter(m => m.moi).at(-1)?.texte || '';
  fil.querySelectorAll('.choix-aide').forEach(x => x.remove());
  fil.insertAdjacentHTML('beforeend', `<form class="laisser" id="laisser" novalidate>
    <div class="champ"><label for="a-nom">Nom</label><input id="a-nom" autocomplete="name" maxlength="80"><p class="erreur" id="e-a-nom"></p></div>
    <div class="champ"><label for="a-telephone">Téléphone</label><input id="a-telephone" type="tel" autocomplete="tel" maxlength="20" placeholder="06 12 34 56 78"><p class="erreur" id="e-a-telephone"></p></div>
    <div class="champ"><label for="a-message">Message</label><textarea id="a-message" rows="3" maxlength="800">${h(q.length > 25 ? q : '')}</textarea><p class="erreur" id="e-a-message"></p></div>
    <p class="mention">Ces informations servent seulement à vous répondre.</p><p class="erreur bloc" id="e-a-global" role="alert"></p>
    <button class="bouton large" type="submit">Envoyer le message</button></form>`);
  $('laisser').onsubmit = envoyer;
  $('laisser').scrollIntoView({ block: 'nearest' });
  $('a-nom').focus();
}
async function envoyer(ev) {
  ev.preventDefault();
  const v = { nom: $('a-nom').value.trim(), telephone: normaliserTelephone($('a-telephone').value), message: $('a-message').value.trim() };
  const erreurs = { nom: v.nom.length < 2 && 'Indiquez votre nom.', telephone: !v.telephone && 'Indiquez un numéro marocain, par exemple 06 12 34 56 78.', message: v.message.length < 5 && 'Écrivez votre message.' };
  for (const c in erreurs) { $(`e-a-${c}`).textContent = erreurs[c] || ''; $(`a-${c}`).setAttribute('aria-invalid', Boolean(erreurs[c])); $(`a-${c}`).setAttribute('aria-describedby', `e-a-${c}`); }
  const premier = Object.keys(erreurs).find(c => erreurs[c]);
  if (premier) return $(`a-${premier}`).focus();
  const b = ev.target.querySelector('.bouton');
  b.disabled = true; b.textContent = 'Envoi…';
  try {
    await base.envoyerMessage(v);
    ajouter({ moi: true, texte: v.message }, { texte: `Merci ${v.nom}, votre message est bien envoyé. Nous vous répondrons au ${v.telephone}.` });
    $('question').focus();
  } catch (err) {
    console.error(err);
    $('e-a-global').textContent = `Le message n’est pas parti. Vérifiez votre connexion et réessayez${whatsapp ? ', ou écrivez-nous sur WhatsApp' : ''}.`;
    b.disabled = false; b.textContent = 'Envoyer le message';
  }
}

function ouvrir() {
  if (!etat.messages.length) etat.messages.push({ texte: assistant.accueil, choix: assistant.choixAccueil });
  if (!aide.open) aide.show();
  $('discuter').setAttribute('aria-expanded', true);
  afficher();
  // Sur téléphone, on n'ouvre pas le clavier tout de suite.
  (matchMedia('(min-width:761px)').matches ? $('question') : $('fermer-aide')).focus();
}
function fermer() { aide.close(); $('discuter').setAttribute('aria-expanded', false); $('discuter').focus(); }
$('discuter').onclick = () => (aide.open ? fermer() : ouvrir());
$('fermer-aide').onclick = fermer;
aide.addEventListener('keydown', ev => { if (ev.key === 'Escape') fermer(); });
$('saisie').onsubmit = ev => { ev.preventDefault(); demander($('question').value); $('question').value = ''; };
fil.addEventListener('click', ev => {
  const b = ev.target.closest('button');
  if (b?.dataset.question) { demander(b.dataset.question); $('question').focus({ preventScroll: true }); }
  else if (b && 'laisser' in b.dataset) formulaire();
  const a = ev.target.closest('a[href*="#"]');
  if (a && a.pathname === location.pathname) fermer();
});
document.addEventListener('click', ev => { const b = ev.target.closest('[data-discuter]'); if (!b) return; ev.preventDefault(); ouvrir(); if (b.dataset.discuter) demander(b.dataset.discuter); });
