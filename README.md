# Dy Rodeo

Boutique en ligne et outil de gestion pour une marque de vêtements (hoodies, t-shirts, accessoires). Projet final, Master Entrepreneuriat & E-Commerce.

- **Boutique** : 62 modèles et 159 variantes répartis en deux collections, choix de la couleur et de la taille, guide des tailles, filtres, panier, commande avec paiement à la livraison.
- **Espace gérant** (`/gerant`) : commandes, statuts, commandes à vérifier, historique par date, messages traités et à traiter, stock par taille, indicateurs, ajout de produits et de collections avec photo.
- **Service client** : assistant automatique sur les pages de la boutique (articles, stock, livraison, échanges), puis WhatsApp ou message au gérant.
- **Données** : Cloud Firestore en temps réel. La commande et la baisse du stock sont écrites dans une même transaction.
- **SEO** : une page par produit, JSON-LD `Product`, `sitemap.xml`, `robots.txt`, images WebP.
- **Automatisations** : alerte de stock, confirmation client, détection d'anomalie, message client, rapport du lundi.

Tant que Firebase n'est pas configuré, le site tourne en mode démonstration : les commandes restent dans le navigateur.

## Mise en route

Suivez [docs/GUIDE.md](docs/GUIDE.md). Vous n'avez qu'un fichier à remplir : `site.config.json`.

| Fichier | Rôle |
|---|---|
| `site.config.json` | Adresse du site, Firebase, livraison, seuils |
| `catalogue.json` | Produits, prix, textes, SEO |
| `collections.json` | Les deux collections : nom, texte, photo |
| `assistant.json` | Questions et réponses de l'assistant |
| `generer.mjs` | Fabrique les pages dans `public/` à chaque déploiement |
| `public/` | Le site publié par Cloudflare |
| `firebase/firestore.rules` | Règles de sécurité à coller dans Firebase |
| `automatisations/Code.gs` | Script à coller dans Google Apps Script |

Histoire de la marque, règles d'échange, prix, stocks, mesures et textes sont fictifs, à visée pédagogique. 

## Photos

Vraies photos issues du [Clothing Dataset](https://github.com/alexeygrigorev/clothing-dataset) d'Alexey Grigorev, placées dans le domaine public (CC0), puis détourées, teintées et recomposées sur fond studio. Les motifs Dy Rodeo sont des créations originales, ajoutées sur les photos. Elles servent à la démonstration : remplacez-les par celles de vos propres articles avant de vendre.

Les images de la Nouvelle collection sont des concepts générés par IA, fournis par la marque et agrandis pour le site.
