/**
 * Dy Rodeo : automatisations (Google Apps Script, gratuit).
 *
 *  1. Alerte de stock      : un produit passe sous 5 unités, ou une taille est épuisée → message au gérant.
 *  2. Confirmation client  : nouvelle commande → récapitulatif par e-mail au client.
 *  3. Détection d'anomalie : montant élevé, ou nouveau client la nuit → alerte avant expédition.
 *  4. Message client       : question laissée dans la discussion → alerte au gérant.
 *  5. Rapport hebdomadaire : lundi vers 8 h → ventes, panier moyen, top 3.
 *
 * Installation : voir docs/GUIDE.md, étape 6.
 * Propriétés du script : EMAIL_GERANT, COMPTE_SERVICE (contenu du fichier JSON),
 * et, si vous voulez Telegram : TELEGRAM_JETON, TELEGRAM_DISCUSSION.
 */
const SEUIL_STOCK = 5;
const TAILLES = ['S', 'M', 'L', 'XL', 'iPhone 15', 'iPhone 16', 'Galaxy S24', 'Galaxy S25', 'Unique'];
const MONTANT_ELEVE = 1500;
const NUIT_DEBUT = 23;
const NUIT_FIN = 6;
const DELAI_LIVRAISON = '2 à 5 jours ouvrés';
const FUSEAU = 'Africa/Casablanca';

/** À lancer une seule fois : crée les deux déclencheurs. */
function installer() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('surveiller').timeBased().everyMinutes(5).create();
  ScriptApp.newTrigger('rapportHebdomadaire').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(8).inTimezone(FUSEAU).create();
  surveiller();
}

/** Toutes les 5 minutes. */
function surveiller() {
  const verrou = LockService.getScriptLock();
  if (!verrou.tryLock(1000)) return;            // l'exécution précédente n'est pas finie
  try {
    alerterStocks_();
    traiterNouvellesCommandes_();
    signalerMessages_();
  } finally {
    verrou.releaseLock();
  }
}

// ---------- 1. Alerte de stock ----------
function alerterStocks_() {
  const lignes = [], aMarquer = [];
  lister_('produits').forEach(p => {
    const soucis = [];
    if (p.stock < SEUIL_STOCK) soucis.push('stock bas');
    TAILLES.filter(t => t !== 'Unique' && p.tailles[t] === 0).forEach(t => soucis.push(`${t} épuisé`));
    const dejaSignales = (p.alerte || '').split(' / ');
    if (soucis.some(x => !dejaSignales.includes(x))) {
      const detail = TAILLES.filter(t => t in p.tailles).map(t => `${t} : ${p.tailles[t]}`).join(', ');
      lignes.push(`- ${p.nom} : ${p.stock} en stock (${detail}) → ${soucis.join(', ')}`);
    }
    // Un souci réglé disparaît de la liste : il sera signalé à nouveau s'il revient.
    if (soucis.join(' / ') !== (p.alerte || '')) aMarquer.push([p.id, soucis.join(' / ')]);
  });
  if (lignes.length) prevenirGerant_(`Stock : ${lignes.length} produit(s) à réapprovisionner`, `Seuil : ${SEUIL_STOCK} unités par produit.\n\n${lignes.join('\n')}`);
  aMarquer.forEach(([id, alerte]) => modifier_('produits', id, { alerte }));
}

// ---------- 2 et 3. Nouvelles commandes ----------
function traiterNouvellesCommandes_() {
  const commandes = lister_('commandes');
  commandes.filter(c => !c.traitee).forEach(c => {
    // Marquée avant l'envoi : en cas de panne, mieux vaut un message manquant que des doublons.
    const motifs = motifsAVerifier_(c, commandes);
    modifier_('commandes', c.id, { traitee: true, aVerifier: motifs.length > 0 });
    if (motifs.length) {
      prevenirGerant_(`À vérifier avant expédition : ${c.id}`, `Motif : ${motifs.join(', ')}\n\n${resume_(c)}`);
    } else {
      prevenirGerant_(`Nouvelle commande ${c.id} : ${c.total} DH`, resume_(c));
    }
    if (c.email) confirmerAuClient_(c);
  });
}

function motifsAVerifier_(c, toutes) {
  const motifs = [];
  if (c.total >= MONTANT_ELEVE) motifs.push('montant élevé');
  const heure = Number(Utilities.formatDate(new Date(c.date), FUSEAU, 'H'));
  const connu = toutes.some(x => x.id !== c.id && x.telephone === c.telephone && x.date < c.date);
  if ((heure >= NUIT_DEBUT || heure < NUIT_FIN) && !connu) motifs.push('nouveau client, la nuit');
  return motifs;
}

function confirmerAuClient_(c) {
  const lignes = c.articles.map(a => `<tr><td style="padding:6px 16px 6px 0">${Number(a.quantite)} × ${html_(libelle_(a))}</td><td align="right">${a.prix * a.quantite} DH</td></tr>`).join('');
  MailApp.sendEmail({
    to: c.email,
    name: 'Dy Rodeo',
    subject: `Votre commande ${c.id} est enregistrée`,
    body: `Bonjour ${c.client},\n\nNous avons bien reçu votre commande.\n\n${resume_(c)}\n\nLivraison estimée : ${DELAI_LIVRAISON}. Paiement à la réception.\n\nDy Rodeo`,
    htmlBody: `<p>Bonjour ${html_(c.client)},</p><p>Nous avons bien reçu votre commande <strong>${c.id}</strong>.</p>
      <table>${lignes}<tr><td style="padding:6px 16px 6px 0">Livraison</td><td align="right">${c.frais ? c.frais + ' DH' : 'Offerte'}</td></tr>
      <tr><td style="padding:6px 16px 6px 0"><strong>Total à la réception</strong></td><td align="right"><strong>${c.total} DH</strong></td></tr></table>
      <p>Livraison estimée : ${DELAI_LIVRAISON}, à ${html_(c.ville)}.</p><p>Dy Rodeo</p>`,
  });
}

// ---------- 4. Messages du service client ----------
function signalerMessages_() {
  lister_('messages').filter(m => !m.traite && !m.signale).forEach(m => {
    modifier_('messages', m.id, { signale: true });
    prevenirGerant_(`Message de ${m.nom}`, `${m.message}\n\n${m.nom}, ${m.telephone}\nRépondre : https://wa.me/${m.telephone.replace(/\D/g, '')}`);
  });
}

// ---------- 5. Rapport du lundi ----------
function rapportHebdomadaire() {
  const debut = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const semaine = lister_('commandes').filter(c => c.date >= debut && c.statut !== 'Annulée');
  const ventes = semaine.reduce((s, c) => s + c.total, 0);
  const parProduit = {};
  semaine.forEach(c => c.articles.forEach(a => { parProduit[a.nom] = (parProduit[a.nom] || 0) + a.quantite; }));
  const top = Object.entries(parProduit).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const bas = lister_('produits').filter(p => p.stock < SEUIL_STOCK);
  prevenirGerant_(`Rapport de la semaine : ${semaine.length} commande(s), ${ventes} DH`, [
    `Commandes : ${semaine.length}`,
    `Ventes : ${ventes} DH`,
    `Panier moyen : ${semaine.length ? Math.round(ventes / semaine.length) + ' DH' : 'aucune commande'}`,
    '', 'Top 3 des produits :',
    ...(top.length ? top.map(([nom, n], i) => `${i + 1}. ${nom} (${n} vendus)`) : ['aucune vente']),
    '', `Stocks à surveiller : ${bas.length ? bas.map(p => `${p.nom} (${p.stock})`).join(', ') : 'aucun'}`,
  ].join('\n'));
}

// ---------- Messages ----------
function resume_(c) {
  return [`Commande ${c.id}`, ...c.articles.map(a => `- ${a.quantite} × ${libelle_(a)} : ${a.prix * a.quantite} DH`),
    `Livraison : ${c.frais ? c.frais + ' DH' : 'offerte'}`, `Total : ${c.total} DH`, '', `${c.client}, ${c.telephone}`, `${c.adresse}, ${c.ville}`].join('\n');
}

function prevenirGerant_(sujet, texte) {
  const p = PropertiesService.getScriptProperties();
  MailApp.sendEmail({ to: p.getProperty('EMAIL_GERANT'), subject: `[Dy Rodeo] ${sujet}`, body: texte });
  const jeton = p.getProperty('TELEGRAM_JETON'), discussion = p.getProperty('TELEGRAM_DISCUSSION');
  if (jeton && discussion) {
    UrlFetchApp.fetch(`https://api.telegram.org/bot${jeton}/sendMessage`, { method: 'post', contentType: 'application/json', payload: JSON.stringify({ chat_id: discussion, text: `${sujet}\n\n${texte}` }), muteHttpExceptions: true });
  }
}

const libelle_ = a => (a.taille === 'Unique' ? a.nom : a.taille.length > 2 ? `${a.nom}, ${a.taille}` : `${a.nom}, taille ${a.taille}`);
const html_ = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- Accès à Firestore ----------
function compte_() { return JSON.parse(PropertiesService.getScriptProperties().getProperty('COMPTE_SERVICE')); }

function jeton_() {
  const cache = CacheService.getScriptCache(), connu = cache.get('jeton');
  if (connu) return connu;
  const cs = compte_(), t = Math.floor(Date.now() / 1000);
  const b64 = x => Utilities.base64EncodeWebSafe(x).replace(/=+$/, '');
  const aSigner = `${b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64(JSON.stringify({ iss: cs.client_email, scope: 'https://www.googleapis.com/auth/datastore', aud: 'https://oauth2.googleapis.com/token', iat: t, exp: t + 3600 }))}`;
  const assertion = `${aSigner}.${b64(Utilities.computeRsaSha256Signature(aSigner, cs.private_key))}`;
  const rep = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', { method: 'post', payload: { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion } });
  const jeton = JSON.parse(rep.getContentText()).access_token;
  cache.put('jeton', jeton, 3000);
  return jeton;
}

function appeler_(chemin, options) {
  const url = `https://firestore.googleapis.com/v1/projects/${compte_().project_id}/databases/(default)/documents/${chemin}`;
  return JSON.parse(UrlFetchApp.fetch(url, Object.assign({ headers: { Authorization: `Bearer ${jeton_()}` } }, options)).getContentText());
}

function lister_(collection) {
  const docs = [];
  let page = '';
  do {
    const r = appeler_(`${collection}?pageSize=300${page ? `&pageToken=${encodeURIComponent(page)}` : ''}`);
    (r.documents || []).forEach(d => docs.push(Object.assign(versObjet_(d.fields || {}), { id: d.name.split('/').pop() })));
    page = r.nextPageToken;
  } while (page);
  return docs;
}

function modifier_(collection, id, valeurs) {
  const fields = {};
  Object.entries(valeurs).forEach(([k, v]) => { fields[k] = typeof v === 'boolean' ? { booleanValue: v } : { stringValue: v }; });
  const masque = Object.keys(valeurs).map(k => `updateMask.fieldPaths=${k}`).join('&');
  appeler_(`${collection}/${encodeURIComponent(id)}?${masque}&currentDocument.exists=true`, { method: 'patch', contentType: 'application/json', payload: JSON.stringify({ fields }) });
}

function versObjet_(fields) { return Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, valeur_(v)])); }
function valeur_(v) {
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return new Date(v.timestampValue).toISOString();
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(valeur_);
  if ('mapValue' in v) return versObjet_(v.mapValue.fields || {});
  if ('nullValue' in v) return null;
  return v.stringValue;
}
