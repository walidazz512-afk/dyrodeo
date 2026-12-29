// Accès aux données : Firestore si Firebase est configuré, sinon démonstration locale.
import { firebaseConfig, catalogue } from './config.js';
import { calculer, numeroCommande, normaliserTelephone, decouper, libelle, somme, ajuster } from './logique.js';

const VERSION = '13.5.1';
export const demo = !firebaseConfig.projectId || !firebaseConfig.apiKey;

export class StockInsuffisant extends Error {
  constructor(nom, reste) { super(reste > 0 ? `Il ne reste que ${reste} × ${nom}. Ajustez la quantité.` : `Rupture de stock : ${nom}. Retirez ce produit du panier pour continuer.`); }
}

// Construit la commande à partir des produits lus en base : jamais avec les prix du panier.
function construire(panier, client, fiche) {
  const articles = [], quantites = {};
  for (const [ligne, quantite] of Object.entries(panier)) {
    const { id, taille } = decouper(ligne), p = fiche(id);
    if (!p) throw new StockInsuffisant(catalogue.find(x => x.id === id)?.nom || id, 0);
    const reste = p.tailles[taille] || 0;
    if (reste < quantite) throw new StockInsuffisant(libelle({ nom: p.nom, taille }), reste);
    articles.push({ id, nom: p.nom, taille, prix: p.prix, quantite });
    (quantites[id] ??= {})[taille] = quantite;
  }
  const { frais, total } = calculer(articles);
  return {
    client: client.nom.trim(), telephone: normaliserTelephone(client.telephone), email: client.email.trim(),
    ville: client.ville.trim(), adresse: client.adresse.trim(), articles, quantites, frais, total, statut: 'En attente',
  };
}

const niveaux = (tailles, q, signe) => { const t = ajuster(tailles, q, signe); return { tailles: t, stock: somme(t) }; };

export default demo ? await baseDemo() : await baseFirebase();

async function baseFirebase() {
  const cdn = m => import(`https://www.gstatic.com/firebasejs/${VERSION}/firebase-${m}.js`);
  const [{ initializeApp }, fs, au] = await Promise.all([cdn('app'), cdn('firestore'), cdn('auth')]);
  const app = initializeApp(firebaseConfig), db = fs.getFirestore(app), auth = au.getAuth(app);
  const refP = id => fs.doc(db, 'produits', id), refC = n => fs.doc(db, 'commandes', n);
  const enCommande = d => {
    const v = d.data({ serverTimestamps: 'estimate' });
    return { ...v, numero: d.id, date: v.date.toDate(), dateExpedition: v.dateExpedition?.toDate() || null };
  };
  return {
    ecouterProduits: (f, err) => fs.onSnapshot(fs.collection(db, 'produits'), s => f(s.docs.map(d => ({ ...d.data(), id: d.id }))), err),
    ecouterCommandes: (f, err, nombre = 300) => fs.onSnapshot(fs.query(fs.collection(db, 'commandes'), fs.orderBy('date', 'desc'), fs.limit(nombre)), s => f(s.docs.map(enCommande)), err),
    // Commande et stock sont écrits ensemble : soit tout passe, soit rien.
    async commander(panier, client) {
      const numero = numeroCommande();
      return fs.runTransaction(db, async t => {
        const lus = {};
        for (const id of new Set(Object.keys(panier).map(l => decouper(l).id))) { const d = await t.get(refP(id)); if (d.exists()) lus[id] = d.data(); }
        const c = construire(panier, client, id => lus[id]);
        t.set(refC(numero), { ...c, date: fs.serverTimestamp() });
        for (const [id, q] of Object.entries(c.quantites)) t.update(refP(id), { ...niveaux(lus[id].tailles, q, -1), derniereCommande: numero });
        return { ...c, numero };
      });
    },
    envoyerMessage: m => fs.addDoc(fs.collection(db, 'messages'), { ...m, traite: false, date: fs.serverTimestamp() }),
    ecouterMessages: (f, err, nombre = 100) => fs.onSnapshot(fs.query(fs.collection(db, 'messages'), fs.orderBy('date', 'desc'), fs.limit(nombre)), s => f(s.docs.map(d => { const v = d.data({ serverTimestamps: 'estimate' }); return { ...v, id: d.id, date: v.date.toDate(), traiteLe: v.traiteLe?.toDate() || null }; })), err),
    marquerTraite: (id, traite = true) => fs.updateDoc(fs.doc(db, 'messages', id), { traite, traiteLe: traite ? fs.serverTimestamp() : null }),
    ajouterProduit: ({ id, ...p }) => fs.setDoc(refP(id), p),
    modifierProduit: (id, p) => fs.updateDoc(refP(id), p),
    retirerProduit: id => fs.deleteDoc(refP(id)),
    async changerStatut(numero, statut) {
      await fs.runTransaction(db, async t => {
        const c = (await t.get(refC(numero))).data();
        if (c.statut === 'Annulée' || c.statut === statut) return;
        const rendus = [];
        if (statut === 'Annulée') for (const [id, q] of Object.entries(c.quantites)) { const d = await t.get(refP(id)); if (d.exists()) rendus.push([id, niveaux(d.data().tailles, q, 1)]); }
        for (const [id, n] of rendus) t.update(refP(id), n);
        t.update(refC(numero), { statut, ...(statut === 'Expédiée' ? { dateExpedition: fs.serverTimestamp() } : {}) });
      });
    },
    marquerVerifiee: numero => fs.updateDoc(refC(numero), { verifiee: true }),
    changerStock: (id, taille, n) => fs.runTransaction(db, async t => {
      const tailles = { ...(await t.get(refP(id))).data().tailles, [taille]: n };
      t.update(refP(id), { tailles, stock: somme(tailles) });
    }),
    // Crée les produits manquants et met à jour textes et prix, sans toucher au stock existant.
    async synchroniser() {
      const existants = new Set((await fs.getDocs(fs.collection(db, 'produits'))).docs.map(d => d.id));
      const lot = fs.writeBatch(db);
      for (const { id, stock, tailles, ...p } of catalogue) lot.set(refP(id), existants.has(id) ? p : { ...p, tailles, stock }, { merge: true });
      await lot.commit();
      return catalogue.filter(p => !existants.has(p.id)).length;
    },
    session: f => au.onAuthStateChanged(auth, f),
    connecter: (mail, passe) => au.signInWithEmailAndPassword(auth, mail, passe),
    deconnecter: () => au.signOut(auth),
  };
}

async function baseDemo() {
  const CLE = 'dyrodeo-demo-5';
  let memoire = null;
  const neuf = () => ({ produits: structuredClone(catalogue), commandes: [], messages: [] });
  const lire = () => { try { const t = localStorage.getItem(CLE); if (t) return JSON.parse(t); } catch { /* stockage indisponible */ } return memoire || neuf(); };
  const abonnes = { produits: [], commandes: [], messages: [] };
  const revive = c => ({ ...c, date: new Date(c.date), dateExpedition: c.dateExpedition ? new Date(c.dateExpedition) : null, traiteLe: c.traiteLe ? new Date(c.traiteLe) : null });
  const vue = (b, k) => (k === 'produits' ? b.produits : b[k].map(revive).sort((x, y) => y.date - x.date));
  const prevenir = b => { for (const k in abonnes) abonnes[k].forEach(f => f(vue(b, k))); };
  const modifier = fn => { const b = lire(); const r = fn(b); memoire = b; try { localStorage.setItem(CLE, JSON.stringify(b)); } catch { /* reste en mémoire */ } prevenir(b); return r; };
  addEventListener('storage', ev => { if (ev.key === CLE) prevenir(lire()); });
  const abonner = (k, f) => { abonnes[k].push(f); f(vue(lire(), k)); return () => { abonnes[k] = abonnes[k].filter(x => x !== f); }; };
  const passer = (b, panier, client, extra = {}) => {
    const c = { ...construire(panier, client, id => b.produits.find(p => p.id === id)), numero: numeroCommande(), date: new Date().toISOString(), ...extra };
    for (const [id, q] of Object.entries(c.quantites)) { const p = b.produits.find(x => x.id === id); Object.assign(p, niveaux(p.tailles, q, -1)); }
    b.commandes.push(c); return c;
  };
  return {
    ecouterProduits: f => abonner('produits', f),
    ecouterCommandes: f => abonner('commandes', f),
    ecouterMessages: f => abonner('messages', f),
    envoyerMessage: async m => modifier(b => { b.messages.push({ ...m, id: crypto.randomUUID(), traite: false, date: new Date().toISOString() }); }),
    marquerTraite: async (id, traite = true) => modifier(b => { Object.assign(b.messages.find(m => m.id === id), { traite, traiteLe: traite ? new Date().toISOString() : null }); }),
    ajouterProduit: async p => modifier(b => { b.produits.push(p); }),
    modifierProduit: async (id, p) => modifier(b => { Object.assign(b.produits.find(x => x.id === id), p); }),
    retirerProduit: async id => modifier(b => { b.produits = b.produits.filter(p => p.id !== id); }),
    commander: async (panier, client) => modifier(b => passer(b, panier, client)),
    changerStatut: async (numero, statut) => modifier(b => {
      const c = b.commandes.find(x => x.numero === numero);
      if (c.statut === 'Annulée' || c.statut === statut) return;
      if (statut === 'Annulée') for (const [id, q] of Object.entries(c.quantites)) { const p = b.produits.find(x => x.id === id); if (p) Object.assign(p, niveaux(p.tailles, q, 1)); }
      if (statut === 'Expédiée') c.dateExpedition = new Date().toISOString();
      c.statut = statut;
    }),
    marquerVerifiee: async numero => modifier(b => { b.commandes.find(c => c.numero === numero).verifiee = true; }),
    changerStock: async (id, taille, n) => modifier(b => { const p = b.produits.find(x => x.id === id); p.tailles[taille] = n; p.stock = somme(p.tailles); }),
    synchroniser: async () => modifier(b => { let n = 0; for (const { stock, tailles, ...p } of catalogue) { const x = b.produits.find(y => y.id === p.id); if (x) Object.assign(x, p); else { b.produits.push({ ...p, tailles: { ...tailles }, stock }); n++; } } return n; }),
    exemples: async () => modifier(b => {
      const il = (jours, h) => { const d = new Date(); d.setDate(d.getDate() - jours); d.setHours(h, 20, 0, 0); return d.toISOString(); };
      const cl = (nom, telephone, ville) => ({ nom, telephone, ville, email: '', adresse: 'Adresse d’exemple, n° 12' });
      [[{ 'tshirt-tour-noir|M': 1, 'casquette-patch-noir|Unique': 1 }, cl('Client exemple A', '0600000001', 'Tétouan'), { date: il(4, 11), statut: 'Livrée', dateExpedition: il(3, 9) }],
       [{ 'hoodie-lasso-noir|L': 1, 'jean-flammes-clair|L': 1 }, cl('Client exemple B', '0600000002', 'Tanger'), { date: il(2, 15), statut: 'Expédiée', dateExpedition: il(1, 17) }],
       [{ 'hoodie-college-bordeaux|M': 5, 'tshirt-flammes-noir|L': 1 }, cl('Client exemple C', '0600000003', 'Rabat'), { date: il(1, 14) }],
       [{ 'coque-tour|iPhone 16': 1 }, cl('Client exemple D', '0600000004', 'Chefchaouen'), { date: il(1, 2) }],
       [{ 'hoodie-lasso-noir|M': 1 }, cl('Client exemple A', '0600000001', 'Tétouan'), { date: il(1, 10) }],
      ].forEach(([p, c, x]) => { try { passer(b, p, c, x); } catch { /* stock insuffisant : on saute */ } });
    }),
    session: f => f({ demo: true }),
  };
}
