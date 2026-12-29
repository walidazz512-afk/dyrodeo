// Fabrique toutes les pages du site à partir de site.config.json et catalogue.json.
// Lancé automatiquement par Cloudflare Pages (commande : node generer.mjs).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = dirname(fileURLToPath(import.meta.url));
const lire = f => JSON.parse(readFileSync(join(ici, f), 'utf8'));
const cfg = lire('site.config.json');
const modeles = lire('catalogue.json');
const assistant = lire('assistant.json');
const whatsapp = cfg.contact.whatsapp.replace(/\D/g, '');
const collections = lire('collections.json').map(c => ({ ...c, modeles: modeles.filter(m => m.collection === c.id) }));
for (const m of modeles) if (!collections.some(c => c.id === m.collection)) throw new Error(`${m.id} : collection inconnue « ${m.collection} »`);
// Un modèle dans une couleur = un produit : sa page, son stock, sa fiche dans Firestore.
const minuscule = s => s.charAt(0).toLowerCase() + s.slice(1);
// Première formule entre 50 et 60 caractères, la longueur conseillée pour Google.
const titre = (nom, seo) => {
  const essais = [`${nom}, ${seo} | Dy Rodeo`, `${nom}, ${seo} unisexe | Dy Rodeo`, `${nom}, ${seo} | Dy Rodeo Maroc`, `${nom} | Dy Rodeo`, `${nom} | Dy Rodeo Maroc`, `${nom} | Boutique Dy Rodeo Maroc`, `${nom}, livraison au Maroc | Dy Rodeo`];
  return essais.find(t => t.length >= 50 && t.length <= 60) || essais.find(t => t.length <= 60);
};
const produits = modeles.flatMap(m => m.couleurs.map(c => {
  const nom = `${m.nom} ${minuscule(c.nom)}`;
  return { ...m, ...c, id: `${m.id}-${c.id}`, modele: m.id, nomModele: m.nom, couleur: c.nom, nom,
    stock: Object.values(c.tailles).reduce((s, n) => s + n, 0),
    alt: `${nom} avec ${m.motif}`,
    titreSEO: titre(nom, m.seo),
    descriptionSEO: `${nom} avec ${m.motif}. ${c.tailles.Unique !== undefined ? 'Taille unique' : m.choix ? 'iPhone et Galaxy' : 'Tailles S à XL'}, livraison partout au Maroc, paiement à la réception.` };
}));
const variantes = m => produits.filter(p => p.modele === m);
const apercu = process.argv[2] === '--apercu';           // liens relatifs, pour un aperçu local
const sortie = apercu ? process.argv[3] : join(ici, 'public');
const SITE = cfg.url.replace(/\/+$/, '');

const e = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const json = o => JSON.stringify(o).replace(/</g, '\\u003c');
const ecrire = (f, t) => { mkdirSync(dirname(join(sortie, f)), { recursive: true }); writeFileSync(join(sortie, f), t); };
const rayons = c => [...new Set(c.modeles.map(m => m.categorie))];
const ancre = c => c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, '-');
const dispo = s => `https://schema.org/${s > 0 ? 'InStock' : 'OutOfStock'}`;

const liens = profondeur => {
  const r = apercu ? '../'.repeat(profondeur) : '/';
  return {
    r,
    accueil: apercu ? `${r}index.html` : '/',
    page: n => apercu ? `${r}${n}.html` : `/${n}`,
  };
};

function page({ chemin, titre, description, corps, script, donnees = [], indexer = true, canonique: adresseFixe = true, profondeur = 0, image = 'partage.png', type = 'website', aide = true }) {
  const l = chemin === '404' && !apercu ? { r: '/', accueil: '/', page: n => `/${n}` } : liens(profondeur);
  const canonique = SITE + (chemin === 'index' ? '/' : `/${chemin}`);
  return `<!DOCTYPE html>
<html lang="fr" data-racine="${l.r}" data-suffixe="${apercu ? '.html' : ''}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(titre)}</title>
<meta name="description" content="${e(description)}">
${indexer ? (adresseFixe ? `<link rel="canonical" href="${canonique}">` : '') : '<meta name="robots" content="noindex">'}
${cfg.codeSearchConsole ? `<meta name="google-site-verification" content="${e(cfg.codeSearchConsole)}">\n` : ''}<meta property="og:type" content="${type}">
<meta property="og:site_name" content="Dy Rodeo">
<meta property="og:title" content="${e(titre)}">
<meta property="og:description" content="${e(description)}">
<meta property="og:image" content="${SITE}/img/${image}">
<meta property="og:locale" content="fr_MA">
<meta name="theme-color" content="#ffffff">
<link rel="icon" href="${l.r}img/favicon.svg" type="image/svg+xml">
<link rel="preload" href="${l.r}polices/archivo.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${l.r}css/style.css">
${donnees.map(d => `<script type="application/ld+json">${json(d)}</script>`).join('\n')}
</head>
<body>
<a class="evitement" href="#contenu">Aller au contenu</a>
<p class="bandeau">Livraison offerte dès ${cfg.livraison.gratuiteDes} DH. Paiement à la réception.</p>
<header class="entete">
  <a class="marque" href="${l.accueil}" aria-label="Dy Rodeo, accueil">DY RODEO</a>
  <nav aria-label="Navigation principale">${collections.map(c => `<a href="${l.page(c.id)}"${chemin === c.id ? ' aria-current="page"' : ''}>${e(c.nom)}</a>`).join('')}</nav>
  <button class="bouton-panier" id="ouvrir-panier" type="button" aria-haspopup="dialog">Panier <span id="compteur" class="compteur">0</span></button>
</header>
<main id="contenu">
${corps(l)}
</main>
<footer class="pied">
  <div class="pied-grille">
    <div><p class="marque">DY RODEO</p><p>Vêtements et accessoires western.<br>Livrés partout au Maroc.</p></div>
    <div><h2>Boutique</h2><ul id="pied-collections">${collections.map(c => `<li><a href="${l.page(c.id)}">${e(c.nom)}</a></li>`).join('')}</ul></div>
    <div><h2>Aide</h2><ul>
      <li><a href="${l.accueil}#marque">La marque</a></li>
      <li><a href="${l.accueil}#livraison">Livraison et paiement</a></li>
      <li><a href="${l.accueil}#echanges">Échanges et retours</a></li>
      <li><a href="${l.accueil}#service-client"${aide ? ' data-discuter' : ''}>Service client</a></li>
      <li><a href="${l.page('confidentialite')}">Données personnelles</a></li>
      ${cfg.contact.email ? `<li><a href="mailto:${e(cfg.contact.email)}">${e(cfg.contact.email)}</a></li>` : ''}
      ${whatsapp ? `<li><a href="https://wa.me/${whatsapp}">WhatsApp</a></li>` : ''}
      <li><a href="${l.page('gerant')}" rel="nofollow">Espace gérant</a></li>
    </ul></div>
  </div>
  <p class="avis-demo" id="avis-demo" hidden>Mode démonstration : les commandes restent dans ce navigateur.</p>
</footer>
<dialog id="panier" class="panier" aria-labelledby="titre-panier">
  <div class="panier-tete"><h2 id="titre-panier">Votre panier</h2><button type="button" class="lien" id="fermer-panier">Fermer</button></div>
  <div id="panier-contenu"></div>
</dialog>
<p id="annonce" class="annonce" role="status"></p>
<script type="module" src="${l.r}js/boutique.js"></script>
${aide ? `<script type="module" src="${l.r}js/discussion.js"></script>\n` : ''}${script ? `<script type="module" src="${l.r}js/${script}"></script>` : ''}
</body>
</html>
`;
}

const image = (l, n, alt, tailles, prioritaire) => `<img src="${l.r}img/${n}-960.webp" srcset="${l.r}img/${n}-480.webp 480w, ${l.r}img/${n}-960.webp 960w" sizes="${tailles}" alt="${e(alt)}" width="960" height="1200"${prioritaire ? ' fetchpriority="high"' : ' loading="lazy"'}>`;
const pastille = p => `style="background:${p.teinte2 ? `linear-gradient(${p.teinte} 50%,${p.teinte2} 50%)` : p.teinte}"`;
const vignette = (m, l) => {
  const v = variantes(m.id), p = v[0];
  return `<li class="carte" data-produit="${p.id}" data-categorie="${e(p.categorie)}" data-prix="${p.prix}">
  <a class="carte-photo" href="${l.page(`produits/${p.id}`)}" tabindex="-1" aria-hidden="true">${image(l, p.id, p.alt, '(max-width:760px) 50vw, 33vw')}${image(l, `${p.id}-detail`, `${p.nom}, gros plan`, '(max-width:760px) 50vw, 33vw').replace('<img', '<img class="survol"')}</a>
  <div class="carte-ligne"><h3><a href="${l.page(`produits/${p.id}`)}">${e(m.nom)}</a></h3><p class="prix" data-champ="prix">${p.prix} DH</p></div>
  <p class="format"><span data-champ="couleur">${e(p.couleur)}</span></p>
  ${v.length > 1 ? `<div class="pastilles" role="group" aria-label="Couleurs de ${e(m.nom)}">${v.map((x, i) => `<button type="button" data-couleur="${x.id}" aria-pressed="${i === 0}" aria-label="${e(x.couleur)}" title="${e(x.couleur)}"><span ${pastille(x)}></span></button>`).join('')}</div>` : ''}
  <p class="etat" data-champ="etat"></p>
  ${p.tailles.Unique !== undefined ? `<button type="button" class="ajouter" data-ajouter="${p.id}">Ajouter au panier</button>` : `<a class="ajouter" href="${l.page(`produits/${p.id}`)}" aria-label="${m.choix ? 'Choisir le modèle' : 'Choisir la taille'} : ${e(m.nom)}">${m.choix ? 'Choisir le modèle' : 'Choisir la taille'}</a>`}
</li>`;
};

const produitLD = p => ({
  '@context': 'https://schema.org', '@type': 'Product', name: p.nom, description: p.descriptionSEO, sku: p.id, category: p.categorie, color: p.couleur, inProductGroupWithID: p.modele,
  ...(p.tailles.Unique === undefined ? { size: Object.keys(p.tailles) } : {}),
  image: [`${SITE}/img/${p.id}-960.webp`, `${SITE}/img/${p.id}-detail-960.webp`], brand: { '@type': 'Brand', name: 'Dy Rodeo' },
  offers: { '@type': 'Offer', url: `${SITE}/produits/${p.id}`, priceCurrency: 'MAD', price: p.prix.toFixed(2), availability: dispo(p.stock), itemCondition: 'https://schema.org/NewCondition' },
});

// ---------- Accueil : le choix de la collection ----------
ecrire('index.html', page({
  chemin: 'index',
  titre: 'Vêtements western et streetwear au Maroc | Dy Rodeo',
  description: 'Hoodies, t-shirts, survêtements, jeans, casquettes, ceintures et sous-vêtements Dy Rodeo aux motifs western. Livraison partout au Maroc.',
  donnees: [{ '@context': 'https://schema.org', '@type': 'Organization', name: 'Dy Rodeo', url: `${SITE}/`, logo: `${SITE}/img/partage.png`, areaServed: 'MA' }],
  corps: l => `<h1 class="accueil-titre">Choisissez votre collection Dy Rodeo</h1>
<div class="choix">
  ${collections.map(c => `<a class="volet" href="${l.page(c.id)}"><img src="${l.r}img/${c.image}.webp" alt="${e(c.alt)}" width="1200" height="1300" fetchpriority="high"><span class="volet-texte"><h2>${e(c.nom)}</h2><span class="volet-phrase">${e(c.phrase)}</span><span class="volet-lien">${c.modeles.length ? `Découvrir les ${c.modeles.length} modèles` : 'Bientôt disponible'}</span></span></a>`).join('\n  ')}
</div>
<section class="histoire" id="marque">
  <div>
    <h2>D’où vient le nom ?</h2>
    <p>« Dy » est le début de <em lang="ary">dyali</em>, « à moi » en darija. « Rodeo » vient de l’espagnol <em lang="es">rodear</em>, « entourer » : le mot désignait le rassemblement du bétail, avant les épreuves de cow-boys.</p>
    <p>Dy Rodeo, c’est donc « mon rodéo ». L’idée est née entre amis, autour de vieux westerns et d’une veste en jean qu’on se prêtait à tour de rôle. Chacun la portait à sa façon, et chacun disait « dyali ».</p>
    <p>La marque garde cet esprit : un style venu de loin, que chacun fait sien.</p>
  </div>
  <div>
    <h2>Ce que propose la marque</h2>
    <ul>
      <li><strong>Des vêtements unisexes</strong>Hoodies, t-shirts, chemises, jeans, joggings et survêtements, du S au XL.</li>
      <li><strong>Des accessoires</strong>Casquettes, bonnets, ceintures, bracelets et coques de téléphone.</li>
      <li><strong>Deux styles</strong>Le western affirmé ou les essentiels unis : ${modeles.length} modèles au total.</li>
    </ul>
  </div>
</section>
<section class="infos" id="livraison"><h2>Livraison et paiement</h2>
  <dl>
    <div><dt>${e(cfg.livraison.delai)}</dt><dd>Délai de livraison estimé, partout au Maroc.</dd></div>
    <div><dt>${cfg.livraison.frais} DH, offerts dès ${cfg.livraison.gratuiteDes} DH</dt><dd>Le même tarif dans toutes les villes.</dd></div>
    <div><dt>Paiement à la réception</dt><dd>En espèces, quand le colis arrive.</dd></div>
  </dl>
</section>
<section class="infos sans-haut" id="echanges"><h2>Échanges et retours</h2>
  <dl>
    <div><dt>7 jours pour changer d’avis</dt><dd>À partir de la réception, pour un échange ou un remboursement. L’article ne doit pas avoir été porté et garde son étiquette.</dd></div>
    <div><dt>Frais de renvoi</dt><dd>À votre charge. En cas de défaut ou d’erreur de notre part, nous les payons.</dd></div>
    <div><dt>Remboursement sous 15 jours</dt><dd>Écrivez-nous${whatsapp ? ' sur WhatsApp' : ''} avec votre numéro de commande pour commencer.</dd></div>
  </dl>
</section>
<section class="aide" id="service-client"><h2>Service client</h2>
  <p>Une question sur une taille, un article ou une commande ? Notre assistant automatique vous répond tout de suite. ${whatsapp ? `Pour parler au gérant, écrivez sur WhatsApp au <span class="nombre">${whatsapp.replace(/^212/, '0').replace(/(\d\d)(?=\d)/g, '$1 ')}</span>, ou laissez un message dans la discussion.` : 'Pour parler au gérant, laissez un message dans la discussion.'}</p>
  <div class="aide-sujets"><button type="button" class="bouton" data-discuter>Poser une question</button>${whatsapp ? `<a class="second aide-lien" href="https://wa.me/${whatsapp}">Écrire sur WhatsApp</a>` : ''}<button type="button" class="second" data-discuter="Livraison">Livraison</button><button type="button" class="second" data-discuter="Choisir ma taille">Choisir ma taille</button><button type="button" class="second" data-discuter="Suivre ma commande">Suivre ma commande</button></div>
</section>`,
}));

// ---------- Une page par collection ----------
for (const c of collections) {
  const pleine = c.modeles.length > 0;
  ecrire(`${c.id}.html`, page({
    chemin: c.id, titre: c.titreSEO, description: c.descriptionSEO, indexer: pleine,
    donnees: pleine ? [{ '@context': 'https://schema.org', '@type': 'ItemList', name: c.nom, itemListElement: produits.filter(p => p.collection === c.id).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/produits/${p.id}` })) }] : [],
    corps: l => (pleine ? `<section class="collection" id="collection">
  <h1>${e(c.nom)}</h1><p class="chapeau">${e(c.texte)}</p>
  <div class="section-tete">
    <div class="filtres" role="group" aria-label="Filtrer par rayon"><button type="button" data-filtre="" aria-pressed="true">Tout</button>${rayons(c).map(x => `<button type="button" data-filtre="${e(x)}" data-ancre="${ancre(x)}" aria-pressed="false">${e(x)}</button>`).join('')}</div>
    <label class="tri">Trier <select id="tri"><option value="">Sélection</option><option value="croissant">Prix croissant</option><option value="decroissant">Prix décroissant</option></select></label></div>
  <ul class="grille" id="grille" data-collection="${c.id}">${c.modeles.map(m => vignette(m, l)).join('\n')}</ul>
</section>` : `<section class="attente"><img src="${l.r}img/${c.image}.webp" alt="${e(c.alt)}" width="1200" height="1300">
  <div><h1>${e(c.nom)}</h1><p>Les premières pièces arrivent bientôt.</p><a class="bouton" href="${l.page(collections.find(x => x.modeles.length).id)}">Voir la ${e(minuscule(collections.find(x => x.modeles.length).nom))}</a></div></section>`),
  }));
}

// ---------- Fiches produits ----------
// Mesures à plat en cm : à remplacer par celles de votre fournisseur.
const MESURES = {
  Hoodies: [['Poitrine', 54, 57, 60, 63], ['Longueur', 67, 70, 73, 76]],
  Survêtements: [['Poitrine', 54, 57, 60, 63], ['Longueur veste', 67, 70, 73, 76], ['Taille pantalon', 34, 36, 39, 42]],
  'T-shirts': [['Poitrine', 50, 53, 56, 59], ['Longueur', 69, 72, 74, 76]],
  'Jeans et joggings': [['Taille', 36, 39, 42, 45], ['Entrejambe', 76, 78, 80, 81]],
  Classiques: [['Poitrine', 51, 54, 57, 60], ['Longueur', 71, 73, 75, 77]],
  'Sous-vêtements': [['Taille', 33, 36, 39, 42], ['Poitrine', 42, 45, 48, 51]],
  Accessoires: [['Longueur ceinture', 85, 95, 105, 115]],
};
const guide = p => {
  const mesures = p.mesures || MESURES[p.categorie];
  return p.tailles.S === undefined || !mesures ? '' : `<details><summary>Guide des tailles</summary><table class="guide"><thead><tr><th>À plat, en cm</th><th>S</th><th>M</th><th>L</th><th>XL</th></tr></thead><tbody>${mesures.map(([n, ...v]) => `<tr><th>${n}</th>${v.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></details>`;
};
for (const p of produits) {
  const collection = collections.find(c => c.id === p.collection), freres = collection.modeles;
  const autres = [...freres.filter(m => m.categorie !== p.categorie), ...freres.filter(m => m.categorie === p.categorie && m.id !== p.modele)]
    .filter((m, i, t) => i >= t.length - 5 || t.findIndex(x => x.categorie === m.categorie) === i).slice(0, 3);
  ecrire(`produits/${p.id}.html`, page({
    chemin: `produits/${p.id}`, titre: p.titreSEO, description: p.descriptionSEO, profondeur: 1, type: 'product', image: `${p.id}-960.webp`,
    donnees: [produitLD(p), { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Boutique', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: collection.nom, item: `${SITE}/${collection.id}` },
      { '@type': 'ListItem', position: 3, name: p.nom, item: `${SITE}/produits/${p.id}` }] }],
    corps: l => `<article class="fiche" data-produit="${p.id}">
  <div class="galerie">${image(l, p.id, p.alt, '(max-width:900px) 85vw, 32vw', true)}${image(l, `${p.id}-detail`, `${p.nom}, gros plan sur la matière`, '(max-width:900px) 85vw, 32vw')}</div>
  <div class="fiche-texte">
    <nav aria-label="Fil d’Ariane" class="ariane"><a href="${l.page(collection.id)}">${e(collection.nom)}</a> / <a href="${l.page(collection.id)}#${ancre(p.categorie)}">${e(p.categorie)}</a></nav>
    <h1>${e(p.nomModele)}</h1>
    <p class="prix" data-champ="prix">${p.prix} DH</p>
    <p class="accroche">${e(p.accroche)}</p>
    <p class="couleur-nom">Couleur : <strong>${e(p.couleur)}</strong></p>
    ${variantes(p.modele).length > 1 ? `<div class="pastilles grandes">${variantes(p.modele).map(x => `<a href="${l.page(`produits/${x.id}`)}" aria-label="${e(x.couleur)}" title="${e(x.couleur)}"${x.id === p.id ? ' aria-current="true"' : ''}><span ${pastille(x)}></span></a>`).join('')}</div>` : ''}
    ${p.tailles.Unique !== undefined ? '' : `<fieldset class="tailles${p.choix ? ' longues' : ''}"><legend>${e(p.choix || 'Taille')}</legend>${Object.keys(p.tailles).map(t => `<label><input type="radio" name="taille" value="${t}"><span>${t}</span></label>`).join('')}</fieldset>
    <p class="erreur" id="e-taille" role="alert"></p>`}
    <p class="etat" data-champ="etat"></p>
    <div class="achat"><label for="quantite" class="cache">Quantité</label><input id="quantite" type="number" inputmode="numeric" min="1" max="20" value="1"><button type="button" class="bouton" data-ajouter="${p.id}">Ajouter au panier</button></div>
    <details open><summary>Description</summary><p>${e(p.description)}</p><dl class="details">${p.details.map(([a, b]) => `<div><dt>${e(a)}</dt><dd>${e(b)}</dd></div>`).join('')}</dl></details>
    ${guide(p)}
    <details><summary>Livraison et paiement</summary><p>Livraison sous ${e(cfg.livraison.delai)}, partout au Maroc. ${cfg.livraison.frais} DH, offerts dès ${cfg.livraison.gratuiteDes} DH d’achat. Vous payez en espèces à la réception. Vous avez 7 jours pour échanger. <a href="${l.accueil}#echanges">Voir les règles</a></p></details>
  </div>
</article>
${autres.length ? `<section class="collection"><h2>À porter avec</h2><ul class="grille">${autres.map(x => vignette(x, l)).join('\n')}</ul></section>` : ''}`,
  }));
}

// ---------- Commande ----------
ecrire('commande.html', page({
  chemin: 'commande', indexer: false, titre: 'Finaliser votre commande | Dy Rodeo', description: 'Vos coordonnées de livraison et le récapitulatif de votre commande.', script: 'commande.js',
  corps: l => `<div class="cadre commande" id="zone-commande">
  <h1>Finaliser la commande</h1>
  <div class="commande-grille">
  <form id="formulaire" novalidate>
    <div class="champ"><label for="nom">Nom complet</label><input id="nom" name="nom" autocomplete="name" required maxlength="80"><p class="erreur" id="e-nom"></p></div>
    <div class="champ"><label for="telephone">Téléphone</label><input id="telephone" name="telephone" type="tel" autocomplete="tel" placeholder="06 12 34 56 78" required maxlength="20"><p class="erreur" id="e-telephone"></p></div>
    <div class="champ"><label for="email">E-mail <span>(facultatif, pour recevoir la confirmation)</span></label><input id="email" name="email" type="email" autocomplete="email" maxlength="120"><p class="erreur" id="e-email"></p></div>
    <div class="champ"><label for="ville">Ville</label><input id="ville" name="ville" autocomplete="address-level2" required maxlength="60"><p class="erreur" id="e-ville"></p></div>
    <div class="champ"><label for="adresse">Adresse</label><textarea id="adresse" name="adresse" rows="3" autocomplete="street-address" required maxlength="250"></textarea><p class="erreur" id="e-adresse"></p></div>
    <p class="mention">Ces informations servent uniquement à livrer votre commande. <a href="${l.page('confidentialite')}">En savoir plus</a></p>
    <p class="erreur bloc" id="e-global" role="alert"></p>
    <button class="bouton" id="valider" type="submit">Confirmer la commande</button>
  </form>
  <aside class="recap"><h2>Récapitulatif</h2><div id="recap"></div></aside>
  </div>
</div>`,
}));

// ---------- Espace gérant ----------
ecrire('gerant.html', page({
  chemin: 'gerant', aide: false, indexer: false, titre: 'Espace gérant | Dy Rodeo', description: 'Suivi des commandes et des stocks.', script: 'gerant.js',
  corps: () => `<div class="cadre gerant">
  <h1>Espace gérant</h1>
  <form id="connexion" hidden>
    <p>Connectez-vous avec le compte gérant créé dans Firebase.</p>
    <div class="champ"><label for="g-email">E-mail</label><input id="g-email" type="email" autocomplete="username" required></div>
    <div class="champ"><label for="g-passe">Mot de passe</label><input id="g-passe" type="password" autocomplete="current-password" required></div>
    <p class="erreur bloc" id="e-connexion" role="alert"></p>
    <button class="bouton" type="submit">Se connecter</button>
  </form>
  <div id="tableau" hidden>
    <p class="ajout-haut"><button type="button" class="bouton" id="ajouter-produit">Ajouter un produit</button></p>
    <p class="fait" id="fait" role="status"></p>
    <p class="erreur bloc" id="e-gerant" role="alert"></p>
    <dl class="chiffres" id="chiffres"></dl>
    <section><div class="catalogue-tete"><h2>Commandes</h2><label class="tri">Afficher <select id="filtre-statut"><option value="">toutes</option><option value="verifier">à vérifier</option><option>En attente</option><option>Confirmée</option><option>Expédiée</option><option>Livrée</option><option>Annulée</option></select></label>
      <label class="tri suite-tri">Période <select id="filtre-periode"><option value="">toutes les dates</option><option value="jour">aujourd’hui</option><option value="hier">hier</option><option value="7">7 derniers jours</option><option value="30">30 derniers jours</option><option value="mois">ce mois-ci</option><option value="dernier">mois dernier</option><option value="dates">choisir les dates</option></select></label></div>
    <p class="dates" id="dates" hidden><label>Du <input type="date" id="date-debut"></label><label>au <input type="date" id="date-fin"></label></p>
    <p class="bilan" id="bilan" role="status"></p>
    <div id="commandes"></div></section>
    <section><h2>Messages des clients</h2><div id="messages"></div></section>
    <section><h2>Produits et stock</h2><div id="stock"></div></section>
    <p class="outils"><button type="button" class="second" id="synchro">Synchroniser le catalogue</button><button type="button" class="second" id="exemples" hidden>Charger des commandes d’exemple</button><button type="button" class="second" id="sortir" hidden>Se déconnecter</button></p>
  </div>
  <dialog id="ajout-produit" class="panier ajout" aria-labelledby="n-titre"><form id="nouveau" novalidate>
    <div class="panier-tete"><h2 id="n-titre">Ajouter un produit</h2><button type="button" class="lien" id="n-fermer">Fermer</button></div>
    <div class="champ"><label for="n-photo">Photo <span>(en hauteur de préférence, elle sera recadrée)</span></label><input id="n-photo" type="file" accept="image/*"><img id="n-apercu" class="apercu-photo" alt="Aperçu de la photo" hidden><p class="erreur" id="e-n-photo"></p></div>
    <div class="champ"><label for="n-nom">Nom du produit</label><input id="n-nom" maxlength="60" placeholder="Hoodie Étoile"><p class="erreur" id="e-n-nom"></p></div>
    <div class="deux"><div class="champ"><label for="n-couleur">Couleur</label><input id="n-couleur" maxlength="30" placeholder="Noir"><p class="erreur" id="e-n-couleur"></p></div>
    <div class="champ"><label for="n-prix">Prix en DH</label><input id="n-prix" type="number" inputmode="numeric" min="1" step="1"><p class="erreur" id="e-n-prix"></p></div></div>
    <div class="champ"><label for="n-collection">Collection</label><select id="n-collection"></select></div>
    <div class="champ" id="n-zone-collection" hidden><label for="n-nom-collection">Nom de la nouvelle collection</label><input id="n-nom-collection" maxlength="40" placeholder="Été 2027"><p class="erreur" id="e-n-nom-collection"></p></div>
    <div class="champ"><label for="n-rayon">Rayon</label><select id="n-rayon"></select></div>
    <div id="n-zone-tailles"><fieldset class="genres"><legend>Tailles</legend><label><input type="radio" name="n-genre" value="lettres" checked>S à XL</label><label><input type="radio" name="n-genre" value="unique">Taille unique</label><label><input type="radio" name="n-genre" value="telephone">Téléphones</label></fieldset>
    <div class="champ"><p class="legende">Quantité en stock</p><div class="niveaux" id="n-stocks"></div><p class="erreur" id="e-n-stocks"></p></div></div>
    <div class="champ"><label for="n-description">Description <span>(facultatif)</span></label><textarea id="n-description" rows="4" maxlength="800"></textarea></div>
    <p class="erreur bloc" id="e-n-global" role="alert"></p>
    <button class="bouton large" type="submit" id="n-envoyer">Mettre en vente</button>
  </form></dialog>
</div>`,
}));

// ---------- Produits et collections ajoutés par le gérant : remplis par ajouts.js ----------
ecrire('article.html', page({
  chemin: 'article', canonique: false, titre: 'Article de la boutique | Dy Rodeo', description: 'Un article de la boutique Dy Rodeo, livré partout au Maroc avec paiement à la réception.',
  corps: () => '<div id="zone-article"><p class="cadre texte">Chargement de l’article…</p></div>',
}));
ecrire('selection.html', page({
  chemin: 'selection', indexer: false, titre: 'Collection | Dy Rodeo', description: 'Une collection de la boutique Dy Rodeo.',
  corps: () => '<div id="zone-selection"><p class="cadre texte">Chargement de la collection…</p></div>',
}));

// ---------- Pages annexes ----------
ecrire('confidentialite.html', page({
  chemin: 'confidentialite', titre: 'Vos données personnelles et leur utilisation | Dy Rodeo', description: 'Quelles informations Dy Rodeo demande lors d’une commande, à quoi elles servent, qui y a accès et comment demander leur suppression.',
  corps: () => `<article class="cadre texte"><h1>Vos données personnelles</h1>
  <h2>Ce que nous demandons</h2><p>Votre nom, votre téléphone, votre ville et votre adresse, pour livrer le colis. L’e-mail est facultatif : il sert à vous envoyer la confirmation.</p>
  <h2>Où elles sont conservées</h2><p>Dans la base de données Firebase de Google. Seul le gérant peut lire les commandes. Votre panier reste dans votre navigateur.</p>
  <h2>Service client</h2><p>L’assistant répond automatiquement et votre discussion reste dans votre navigateur. Si vous laissez un message, votre nom, votre téléphone et votre texte sont enregistrés au même endroit que les commandes, pour vous répondre. Si vous choisissez WhatsApp, ce sont les règles de WhatsApp qui s’appliquent.</p>
  <h2>Vos droits</h2><p>La loi marocaine 09-08 vous permet de consulter, de corriger ou de faire supprimer vos données. ${cfg.contact.email ? `Écrivez à <a href="mailto:${e(cfg.contact.email)}">${e(cfg.contact.email)}</a>.` : 'Adressez votre demande au gérant de la boutique.'}</p></article>`,
}));
ecrire('404.html', page({
  chemin: '404', indexer: false, titre: 'Page introuvable | Dy Rodeo', description: 'Cette page n’existe pas.',
  corps: l => `<div class="cadre texte"><h1>Cette page n’existe pas</h1><p>Le lien est peut-être ancien.</p><a class="bouton" href="${l.accueil}">Revenir à l’accueil</a></div>`,
}));

// ---------- Fichiers techniques ----------
const adresses = ['/', ...collections.filter(c => c.modeles.length).map(c => `/${c.id}`), ...produits.map(p => `/produits/${p.id}`), '/confidentialite'];
ecrire('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${adresses.map(a => `  <url><loc>${SITE}${a}</loc></url>`).join('\n')}
</urlset>
`);
// /gerant et /commande portent une balise noindex : il ne faut pas les bloquer ici, sinon Google ne la lirait pas.
ecrire('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
// Les textes de l'assistant reprennent les tarifs et mesures du site.
const poitrine = ['S', 'M', 'L', 'XL'].map((t, i) => `${t} ${MESURES.Hoodies[0][i + 1]} cm`).join(', ');
const reponsesPretes = JSON.parse(JSON.stringify(assistant).replaceAll('{delai}', cfg.livraison.delai).replaceAll('{frais}', cfg.livraison.frais).replaceAll('{gratuiteDes}', cfg.livraison.gratuiteDes).replaceAll('{poitrine}', poitrine));
ecrire('js/config.js', `// Fichier généré : modifiez site.config.json ou catalogue.json, pas celui-ci.
export const livraison = ${JSON.stringify(cfg.livraison)};
export const gestion = ${JSON.stringify(cfg.gestion)};
export const whatsapp = ${JSON.stringify(whatsapp)};
export const assistant = ${JSON.stringify(reponsesPretes)};
export const collections = ${JSON.stringify(collections.map(({ id, nom }) => ({ id, nom })))};
export const rayons = ${JSON.stringify([...new Set(modeles.map(m => m.categorie))])};
export const firebaseConfig = ${JSON.stringify(cfg.firebase, null, 2)};
export const catalogue = ${JSON.stringify(produits.map(({ id, nom, modele, couleur, collection, categorie, prix, tailles, stock, descriptionSEO }) => ({ id, nom, modele, couleur, collection, categorie, prix, tailles, stock, image: `/img/${id}-960.webp`, descriptionSEO })), null, 1)};
`);
console.log(`${adresses.length + 5 + collections.filter(c => !c.modeles.length).length} pages générées pour ${SITE}${cfg.firebase.projectId ? '' : ' (mode démonstration : Firebase non configuré)'}`);
