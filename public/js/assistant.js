// Assistant du service client : choisit une réponse, sans affichage. Les textes sont dans assistant.json.
import { assistant, gestion } from './config.js';
import { TAILLES, dh, enTaille } from './logique.js';

export const normaliser = s => String(s).toLowerCase().replace(/œ/g, 'oe').replace(/\b(qu|[cdjlmnst])['’]/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ').trim();
// « mot* » accepte toutes les fins de mot, « mot » seul doit être exact.
const contient = (q, mot) => { const m = normaliser(mot); return ` ${q} `.includes(mot.endsWith('*') ? ` ${m}` : ` ${m} `); };
const racineMot = m => ({ blanche: 'blanc', blanches: 'blanc' }[m] || (m.length > 3 ? m.replace(/s$/, '').replace(/e$/, '') : m));

const TYPES = [
  ['hoodie', ['hoodie*', 'hoody', 'sweat*', 'capuche*']], ['t shirt', ['t shirt*', 'tshirt*', 'tee shirt*', 'teeshirt*', 'تيشورت']], ['survetement', ['survet*', 'ensemble*', 'tracksuit*', 'jogging complet']],
  ['jean', ['jean*', 'denim', 'baggy']], ['jogging', ['jogging*', 'jooking*', 'pantalon de sport', 'bas de jogging']], ['casquette', ['casquette*', 'casket*', 'kaskit*', 'cap']], ['bonnet', ['bonnet*', 'beanie*']], ['chapeau', ['chapeau*']],
  ['ceinture', ['ceinture*', 'sebta', 'semta', 'belt*']], ['pochette', ['pochette*']], ['etui', ['etui*']], ['coque', ['coque*', 'iphone*', 'galaxy*', 'samsung']], ['bracelet', ['bracelet*', 'bijou*', 'jonc*']], ['gourmette', ['gourmette*', 'chaine*']],
  ['boxer', ['boxer*', 'calecon*', 'slip*']], ['debardeur', ['debardeur*']], ['chaussette', ['chaussette*', 'tqacher', 't9acher']], ['chemise', ['chemise*']], ['polo', ['polo*']], ['pull', ['pull*', 'tricot*', 'col roule']],
  ['cardigan', ['cardigan*', 'gilet*']], ['pantalon', ['pantalon*', 'serwal*']], ['veste', ['veste*', 'bomber*', 'blouson*']], ['blazer', ['blazer*', 'costume*']], ['manteau', ['manteau*', 'manto']],
];
const RAYONS = [['Accessoires', ['accessoire*', 'cadeau*']], ['Sous-vêtements', ['sous vetement*', 'underwear*']], ['Classiques', ['classique*', 'habille*', 'chic']]];
// Familles de couleurs et mots courants en darija.
const FAMILLES = { bleu: 'marin indigo', vert: 'kaki sapin', marron: 'brun cognac camel rouill', beig: 'sabl crem ecru', blanc: 'ecru ivoir', jaun: 'moutard', violet: 'lavand', roug: 'briqu bordeaux' };
const DARIJA = { k7el: 'noir', k7al: 'noir', kahla: 'noir', byed: 'blanc', bied: 'blanc', '7mer': 'roug', zre9: 'bleu', khder: 'vert', gri: 'gris', brown: 'marron', black: 'noir', white: 'blanc', red: 'roug', blue: 'bleu', green: 'vert', grey: 'gris', gray: 'gris', pink: 'ros', اسود: 'noir', ابيض: 'blanc' };
const COULEURS = 'noir blanc gris bleu roug vert marron beig jaun violet orang ros bordeaux kaki marin indigo sabl crem ecru camel cognac lavand moutard turquois dor argent'.split(' ');
const VIDES = new Set('et a de en dy rodeo lot du la le les un une avec pour telephon col boucl deux maill ton'.split(' '));

const motsProduit = p => {
  const m = new Set(normaliser(`${p.nom} ${p.couleur}`).split(' ').map(racineMot).filter(x => !VIDES.has(x) && !/^\d+$/.test(x)));
  const proches = Object.entries(FAMILLES).filter(([, l]) => l.split(' ').some(x => m.has(x))).map(([f]) => f);
  return { m, proches };
};
const ancre = c => normaliser(c).replace(/[^a-z]+/g, '-');

function lireTaille(brut, q) {
  const tel = q.match(/iphone (\d+)|(?:galaxy |samsung )?s ?(2\d)\b/);
  if (tel) return tel[1] ? `iPhone ${tel[1]}` : `Galaxy S${tel[2]}`;
  if (/\b(xxl|xxxl|2xl|3xl|xs|xxs)\b/.test(q)) return 'absente';
  const m = q.match(/\b(?:taille|size|en|le|la) (xl|s|m|l)\b/) || q.match(/\b(xl)\b/) || brut.trim().match(/^(xl|s|m|l)\s*\??$/i);
  if (m) return m[1].toUpperCase();
  return /\bsmall\b/.test(q) ? 'S' : /\bmedium\b/.test(q) ? 'M' : /\blarge\b/.test(q) ? 'L' : null;
}

const enStock = p => TAILLES.filter(t => p.tailles[t] > 0);
const uneTaille = p => 'Unique' in p.tailles;
export const disponibilite = p => (p.stock <= 0 ? 'Épuisé' : uneTaille(p) ? (p.stock < gestion.seuilStock ? `Plus que ${p.stock}` : 'En stock') : `En stock : ${enStock(p).join(', ')}`);

function phrase(p, taille) {
  const debut = `${p.nom} : ${dh(p.prix)}.`;
  if (p.stock <= 0) return `${debut} Épuisé pour le moment.`;
  if (uneTaille(p)) return `${debut} ${p.stock < gestion.seuilStock ? `Il en reste ${p.stock}.` : 'En stock, taille unique.'}`;
  if (taille && taille in p.tailles) {
    const n = p.tailles[taille];
    return n > 0 ? `${debut} ${n < gestion.seuilStock ? `Il en reste ${n}` : 'Disponible'} ${taille.length > 2 ? 'pour' : 'en'} ${enTaille(taille)}.` : `${debut} Épuisé ${taille.length > 2 ? 'pour' : 'en'} ${enTaille(taille)}. Il reste : ${enStock(p).join(', ')}.`;
  }
  return `${debut} ${taille ? `Nous ne l’avons pas pour ${enTaille(taille)}. ` : ''}Disponible en : ${enStock(p).join(', ')}.`;
}

function chercher(brut, q, produits, courant) {
  const actif = produits.find(p => p.id === courant);
  const taille = lireTaille(brut, q), budget = Number(q.match(/(?:moins de|maximum|max|jusqu a|jusqua|budget(?: de)?|sous) (\d+)/)?.[1]) || null;
  const jetons = q.split(' ').map(x => DARIJA[x] || racineMot(x));
  const types = TYPES.filter(([, mots]) => mots.some(m => contient(q, m))).map(([t]) => t);
  const rayons = types.length ? [] : RAYONS.filter(([, mots]) => mots.some(m => contient(q, m))).map(([r]) => r);
  const fiches = produits.map(p => ({ p, ...motsProduit(p), nom: ` ${normaliser(p.nom)}` }));
  const motsTypes = new Set(types.flatMap(t => t.split(' ')).map(racineMot));
  const cles = [...new Set(jetons)].filter(j => !VIDES.has(j) && !motsTypes.has(j) && (COULEURS.includes(j) || fiches.some(f => f.m.has(j))));
  const surArticle = /\b(prix|combien|coute|stock|dispo\w*|taille\w*|couleur\w*|reste|ch7al|chhal|bch7al|kayn|kayna|price|avez|celui|ce|cet|cette)\b/.test(q);

  let choisis = fiches;
  if (types.length) choisis = fiches.filter(f => types.some(t => f.nom.includes(` ${t}`)));
  else if (rayons.length) choisis = fiches.filter(f => rayons.includes(f.p.categorie));
  else if (cles.length && actif && cles.every(c => COULEURS.includes(c))) choisis = fiches.filter(f => f.p.modele === actif.modele);
  else if (!cles.length && !budget) {
    if (!actif || !(taille || surArticle)) return null;
    if (/couleur/.test(q)) { const v = produits.filter(p => p.modele === actif.modele); return { texte: v.length > 1 ? `Ce modèle existe en ${v.length} couleurs : ${v.map(p => p.couleur.toLowerCase()).join(', ')}.` : `Ce modèle existe seulement en ${actif.couleur.toLowerCase()}.`, ids: v.slice(0, 4).map(p => p.id) }; }
    if (taille === 'absente') return { texte: 'Nos vêtements vont du S au XL.', ids: [actif.id] };
    return { texte: phrase(actif, taille), ids: [actif.id] };
  }
  if (!choisis.length) return null;

  // On garde les articles qui partagent le plus de mots avec la question.
  const note = f => cles.reduce((s, c) => s + (f.m.has(c) ? 2 : f.proches.includes(c) ? 1 : 0), 0);
  const meilleur = Math.max(...choisis.map(note));
  const avant = [];
  const absentes = cles.filter(c => COULEURS.includes(c) && !choisis.some(f => f.m.has(c) || f.proches.includes(c)));
  if (absentes.length) avant.push('Nous n’avons pas cette couleur pour cet article.');
  let l = choisis.filter(f => note(f) === meilleur).map(f => f.p);
  if (budget) {
    const b = l.filter(p => p.prix <= budget);
    if (b.length) l = b; else avant.push(`Rien à moins de ${budget} DH dans cette recherche. Le premier prix est ${dh(Math.min(...l.map(p => p.prix)))}.`);
    l = [...l].sort((x, y) => (b.length ? 0 : x.prix - y.prix));
  }
  if (taille === 'absente') avant.push('Nos vêtements vont du S au XL.');
  else if (taille) {
    const t = l.filter(p => p.tailles[taille] > 0);
    if (t.length) l = t;
    else if (l.length > 1) avant.push(taille.length > 2 ? `Nous n’avons rien pour ${taille}. Nos coques existent pour iPhone 15, iPhone 16, Galaxy S24 et Galaxy S25.` : `Rien en ${enTaille(taille)} pour le moment.`);
  } else { const s = l.filter(p => p.stock > 0); if (s.length) l = s; }

  const modeles = [...new Set(l.map(p => p.modele))];
  if (l.length === 1) return { texte: [...avant, phrase(l[0], taille === 'absente' ? null : taille)].join(' '), ids: [l[0].id] };
  if (modeles.length === 1) return { texte: [...avant, `${l[0].nom.slice(0, l[0].nom.length - l[0].couleur.length).trim()} : ${dh(l[0].prix)}. ${l.length} couleurs disponibles${taille && taille !== 'absente' ? ` ${taille.length > 2 ? 'pour' : 'en'} ${enTaille(taille)}` : ''}.`].join(' '), ids: l.slice(0, 4).map(p => p.id) };
  const un = modeles.map(m => l.find(p => p.modele === m)), vus = un.slice(0, 3);
  const lieux = [...new Map(un.filter(p => !p.collectionNom).map(p => [`${p.collection}#${ancre(p.categorie)}`, p])).entries()].slice(0, 3);
  return {
    texte: [...avant, un.length > 3 ? `J’ai trouvé ${un.length} modèles. En voici trois.` : `J’ai trouvé ${un.length} modèles.`].join(' '), ids: vus.map(p => p.id),
    liens: un.length > 3 ? lieux.map(([page, p]) => [`${p.categorie}, ${p.collection === 'collection-privee' ? 'Collection privée' : 'Nouvelle collection'}`, page]) : [],
  };
}

// Renvoie { texte, ids, liens, choix, humain, inconnu }.
export function repondre(question, produits, courant = null) {
  const q = normaliser(question);
  const versReponse = r => ({ id: r.id, texte: r.texte, liens: r.liens || (r.lien ? [r.lien] : []), choix: r.choix || [], humain: Boolean(r.humain), ids: [] });
  const trouver = id => versReponse(assistant.reponses.find(r => r.id === id));
  if (/\bdy \d{8} [a-z0-9]{6}\b/.test(q)) return trouver('suivi');
  const notes = assistant.reponses.map(r => ({ r, n: Math.max(0, ...r.mots.filter(m => contient(q, m)).map(m => m.length)) })).filter(x => x.n).sort((a, b) => b.n - a.n);
  const forte = notes.find(x => !x.r.faible);
  if (forte) return versReponse(forte.r);
  const p = chercher(question, q, produits, courant);
  if (p) return { id: 'produit', liens: [], choix: [], humain: false, ...p };
  if (notes.length) return versReponse(notes[0].r);
  return { id: 'inconnu', texte: assistant.inconnu, ids: [], liens: [], choix: ['Délai et prix de livraison', 'Faire un échange', 'Quelle taille choisir ?'], humain: true, inconnu: true };
}
