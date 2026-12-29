# Mettre Dy Rodeo en ligne

Il vous faut un compte Google, un compte GitHub et un compte Cloudflare. Tout tient dans les offres gratuites. Suivez les étapes dans l'ordre. Les libellés des boutons peuvent légèrement changer d'une console à l'autre.

## 1. Créer la base Firebase

1. Ouvrez <https://console.firebase.google.com> et créez un projet, par exemple `dyrodeo`.
2. **Firestore Database** > **Créer une base de données**. Choisissez une région européenne et le **mode production**.
3. **Authentication** > **Commencer** > activez **Adresse e-mail/Mot de passe**.
4. Onglet **Users** > **Ajouter un utilisateur** : c'est le compte du gérant. Copiez ensuite son **UID**.
5. Ouvrez `firebase/firestore.rules`, remplacez `COLLER_ICI_UID_DU_GERANT` par cet UID, puis collez tout le fichier dans **Firestore Database** > **Règles** et cliquez sur **Publier**.
6. **Paramètres du projet** > **Vos applications** > icône Web `</>`. Enregistrez l'application. Firebase affiche un bloc `firebaseConfig` : gardez-le ouvert.

## 2. Remplir `site.config.json`

- `firebase` : recopiez les six valeurs de `firebaseConfig`. Ces valeurs sont publiques par nature ; ce sont les règles de l'étape 1 qui protègent les données.
- `url` : l'adresse de votre futur site, `https://NOM-DU-PROJET.pages.dev`.
- `contact` : l'e-mail et le numéro WhatsApp de la boutique (facultatif).

## 3. Déposer le projet sur GitHub

Le projet contient environ 800 fichiers, à cause des photos. Le site de GitHub n'en accepte que 100 à la fois : utilisez l'application gratuite **GitHub Desktop**.

1. Installez-la depuis <https://desktop.github.com> et connectez-vous à votre compte GitHub.
2. Décompressez `dyrodeo.zip`. Dans GitHub Desktop : **File** > **Add local repository**, puis choisissez le dossier `dyrodeo`. L'application propose de créer un dépôt à cet endroit : acceptez avec **create a repository**, puis **Create repository**.
3. Cliquez sur **Publish repository** et décochez **Keep this code private**.
4. Vérifiez sur github.com que `generer.mjs` apparaît bien à la racine du dépôt.

Pour une modification ensuite : changez le fichier sur votre ordinateur, puis **Commit to main** et **Push origin**. Le site se republie seul.

## 4. Publier avec Cloudflare Pages

1. Sur <https://dash.cloudflare.com>, ouvrez **Workers & Pages** > **Create application**.
2. En bas de page, choisissez **Get started** ou **Continue to Pages**, puis **Import an existing Git repository**.
3. Choisissez GitHub, puis votre dépôt, puis **Begin setup**, et renseignez :

| Champ | Valeur |
|---|---|
| Project name | celui utilisé dans `url` |
| Production branch | `main` |
| Build command | `node generer.mjs` |
| Build output directory | `public` |

4. **Save and Deploy**. Si l'adresse obtenue diffère de `url`, corrigez `site.config.json` sur GitHub : le site se republie seul.
5. Ouvrez `/gerant`, connectez-vous et cliquez sur **Synchroniser le catalogue**. Tous les produits arrivent dans Firestore.
6. Passez une commande de test, puis vérifiez dans Firestore que `commandes` contient la commande et que le stock de la taille choisie a baissé.

## 5. Référencer avec Google Search Console

1. Sur <https://search.google.com/search-console>, ajoutez une propriété de type **Préfixe de l'URL** avec votre adresse.
2. Méthode **Balise HTML** : copiez uniquement la valeur de `content="..."` dans `codeSearchConsole` (`site.config.json`). Attendez la republication, puis cliquez sur **Valider**.
3. **Faites la capture d'écran** : c'est le livrable n° 3.
4. **Sitemaps** > saisissez `sitemap.xml` > **Envoyer**.
5. **Inspection de l'URL** > testez la page d'accueil et une fiche produit > **Demander une indexation**. L'apparition dans Google peut prendre de quelques jours à quelques semaines.

Contrôle utile : <https://search.google.com/test/rich-results> doit reconnaître le bloc `Product` d'une fiche.

## 6. Activer les automatisations

Utilisez le compte Google propriétaire du projet Firebase : le script agit avec ses droits, sans clé secrète.

1. Sur <https://script.google.com>, créez un projet et collez-y `automatisations/Code.gs`. Vérifiez `PROJET_FIREBASE` en haut du fichier.
2. **Paramètres du projet** > cochez l'affichage du fichier manifeste `appsscript.json`, puis collez-y `automatisations/appsscript.json`.
3. Choisissez la fonction `installer`, cliquez sur **Exécuter** et acceptez les autorisations. Le hoodie zippé Shérif bleu roi (3 en stock, taille XL épuisée) déclenche aussitôt une première alerte.
4. Passez une commande avec votre e-mail : la confirmation arrive en 5 minutes au plus.
5. Pour montrer le rapport sans attendre lundi, exécutez `rapportHebdomadaire`.

Les alertes vont au compte qui installe le script. Pour une autre adresse, ajoutez la propriété de script `EMAIL_GERANT`. Pour Telegram, ajoutez `TELEGRAM_JETON` et `TELEGRAM_DISCUSSION`.

## Vérifier la sécurité

Dans Firestore > **Règles** > **Test des règles**, sans authentification : `get` sur `/produits/hoodie-lasso-noir` doit être **autorisé**, `get` sur `/commandes/test` et sur `/messages/test` doit être **refusé**.

## Modifier la boutique ensuite

- **Ajouter un produit sans toucher au code** : dans l'espace gérant, bouton **Ajouter un produit** (photo, nom, couleur, prix, collection, rayon, tailles et stock). La liste des collections permet aussi d'en créer une, qui apparaît alors dans le menu. **Modifier** et **Retirer** se trouvent dans le tableau « Produits et stock ». La photo est réduite à environ 90 Ko et rangée dans la fiche Firestore : pas besoin de Firebase Storage, qui demande une carte bancaire. Toutes les pages chargent ces photos : au-delà d'une trentaine de produits ajoutés, passez-les dans `catalogue.json`, ce qui leur donne aussi une page prête pour Google et une place dans le sitemap.
- **Prix, textes, produit du catalogue** : modifiez `catalogue.json` sur GitHub, puis cliquez sur **Synchroniser le catalogue** dans l'espace gérant. Chaque modèle a une liste `couleurs` : une couleur devient une page et un stock. Une nouvelle couleur demande aussi quatre images au format portrait 4:5 dans `public/img` : `modele-couleur-480.webp`, `modele-couleur-960.webp`, et les gros plans `modele-couleur-detail-480.webp` et `modele-couleur-detail-960.webp`.
- **Collections** : chaque modèle porte un champ `collection` (`collection-privee` ou `nouvelle-collection`). Les noms, textes et photos des collections sont dans `collections.json`. Tant qu'une collection est vide, son volet affiche « Bientôt disponible ».
- **Tailles** : dans `catalogue.json`, `tailles` accepte S, M, L, XL, `Unique` pour un accessoire, ou un modèle de téléphone pour les coques. Pour ajouter un modèle de téléphone, ajoutez-le aussi dans `public/js/logique.js`, `firebase/firestore.rules` et `automatisations/Code.gs`.
- **Guide des tailles** : les mesures sont au début de la partie « Fiches produits » de `generer.mjs`. Remplacez-les par celles de votre fournisseur.
- **Assistant du service client** : ses réponses sont dans `assistant.json`. `mots` liste les mots qui déclenchent la réponse (`livr*` accepte livraison, livrer, livré). Les textes `{frais}`, `{delai}` et `{gratuiteDes}` reprennent `site.config.json`.
- **Règles d'échange et histoire de la marque** : sur la page d'accueil, dans `generer.mjs`, sections `marque` et `echanges`. Si vous changez les règles, changez aussi la réponse `echange` de l'assistant.
- **Confirmation sur WhatsApp** : après sa commande, le client touche « Oui, je confirme » et WhatsApp s'ouvre avec le message prêt pour la boutique. Dans l'espace gérant, « Demander la confirmation sur WhatsApp » prépare le message dans l'autre sens. Pour répondre automatiquement, activez le message d'accueil dans l'application gratuite WhatsApp Business. Un envoi sans aucun geste demanderait l'API WhatsApp Business de Meta, payante au message.
- **Numéro WhatsApp** : `contact.whatsapp` dans `site.config.json`. Il est visible par tous les visiteurs. Laissez-le vide pour le retirer.
- **Stock** : taille par taille, directement dans l'espace gérant.
