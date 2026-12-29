import base from './donnees.js';
import { livraison, whatsapp } from './config.js';
import { calculer, dh, valider, libelle, lienWhatsapp, detailCommande } from './logique.js';
import { lirePanier, ecrirePanier, lignes, h } from './boutique.js';

const $ = id => document.getElementById(id);
const CHAMPS = ['nom', 'telephone', 'email', 'ville', 'adresse'];
let fini = false;

function recap() {
  if (fini) return;
  const l = lignes(), t = calculer(l);
  $('valider').disabled = !l.length || l.length < Object.keys(lirePanier()).length;   // un article ajouté par le gérant attend la réponse de la base
  $('recap').innerHTML = l.length
    ? `<ul>${l.map(x => `<li><span>${x.quantite} × ${h(libelle(x))}</span><span>${dh(x.prix * x.quantite)}</span></li>`).join('')}<li><span>Livraison</span><span>${t.frais ? dh(t.frais) : 'Offerte'}</span></li><li class="somme"><span>Total à la livraison</span><span>${dh(t.total)}</span></li></ul>`
    : '<p>Votre panier est vide. Choisissez d’abord un produit dans la boutique.</p>';
}
addEventListener('panier', recap);
recap();

const lireFormulaire = () => Object.fromEntries(CHAMPS.map(c => [c, $(c).value]));
function montrer(erreurs) {
  for (const c of CHAMPS) {
    $(`e-${c}`).textContent = erreurs[c] || '';
    $(c).setAttribute('aria-invalid', Boolean(erreurs[c]));
    $(c).setAttribute('aria-describedby', `e-${c}`);
  }
}
for (const c of CHAMPS) $(c).addEventListener('input', () => { if ($(`e-${c}`).textContent) montrer(valider(lireFormulaire())); });

$('formulaire').addEventListener('submit', async ev => {
  ev.preventDefault();
  const client = lireFormulaire(), erreurs = valider(client);
  montrer(erreurs);
  $('e-global').textContent = '';
  const premier = CHAMPS.find(c => erreurs[c]);
  if (premier) return $(premier).focus();
  const b = $('valider');
  b.disabled = true; b.textContent = 'Enregistrement…';
  try {
    const c = await base.commander(lirePanier(), client);
    fini = true;
    ecrirePanier({});
    $('zone-commande').innerHTML = `<div class="merci"><h1 tabindex="-1" id="merci">Commande enregistrée</h1>
      <p>Merci ${h(c.client)}. Votre numéro de commande est <strong>${c.numero}</strong>.</p>
      <p>Vous paierez <strong>${dh(c.total)}</strong> à la réception, sous ${h(livraison.delai)}. Le gérant vous contactera au ${h(c.telephone)}${c.email ? ` et vous recevrez un récapitulatif à ${h(c.email)}` : ''}.</p>
      ${whatsapp ? `<div class="confirmer"><h2>Dernière étape : confirmez votre commande</h2>
        <p>Êtes-vous sûr de vouloir cette commande ? WhatsApp s’ouvre avec un message déjà écrit : touchez simplement « Envoyer ».</p>
        <div class="aide-sujets"><a class="bouton" target="_blank" rel="noopener" href="${h(lienWhatsapp(whatsapp, `Bonjour Dy Rodeo, OUI, je confirme ma commande ${c.numero}.\n${detailCommande(c)}`))}">Oui, je confirme sur WhatsApp</a>
        <a class="second aide-lien" target="_blank" rel="noopener" href="${h(lienWhatsapp(whatsapp, `Bonjour Dy Rodeo, NON, je veux annuler ma commande ${c.numero}.`))}">Non, je veux annuler</a></div></div>` : ''}
      <p><a href="${racineAccueil()}">Retour à la boutique</a></p></div>`;
    $('merci').focus(); scrollTo(0, 0);
  } catch (err) {
    console.error(err);
    $('e-global').textContent = err.constructor.name === 'StockInsuffisant' ? err.message : 'La commande n’a pas pu être enregistrée. Vérifiez votre connexion, puis réessayez : votre panier est conservé.';
    b.disabled = false; b.textContent = 'Confirmer la commande';
  }
});
const racineAccueil = () => { const { racine, suffixe } = document.documentElement.dataset; return suffixe ? `${racine}index.html` : '/'; };
