# Automatisation 4 : rédiger une fiche produit avec l'IA

À coller dans Claude ou AI Studio pour chaque nouveau produit. Relisez toujours le résultat : l'IA peut inventer une matière, une origine ou une certification.

> Rédige la fiche d'un produit pour la boutique Dy Rodeo.
> Nom : [NOM]. Format : [FORMAT]. Prix : [PRIX] DH. Catégorie : [CATÉGORIE]. Mots-clés : [MOT 1], [MOT 2], [MOT 3].
> Réponds avec un seul objet JSON contenant les clés : id (minuscules et tirets), nom, format, collection (« nouvelle-collection »), categorie, prix, seo (2 à 4 mots pour le titre Google), motif (ce que l'on voit sur le vêtement, à l'intérieur d'une phrase), accroche (une phrase), description (deux ou trois phrases concrètes), details (quatre paires intitulé/valeur), couleurs (liste d'objets id, nom, teinte en hexadécimal, tailles avec les quantités).
> N'invente ni label, ni origine, ni composition du tissu. Écris « À COMPLÉTER » si une information manque.

Ajoutez l'objet obtenu à la liste de `catalogue.json`. Le titre SEO, la méta-description et le texte alternatif de chaque couleur sont construits automatiquement à partir de `nom`, `seo` et `motif`.
