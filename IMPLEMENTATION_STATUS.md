# Journal de réalisation · ATLAS 3

Point de départ vérifié le 17 décembre 2026 sur la branche privée `feature/atlas-v2-ml` à `90640b6`. Travail isolé sur `feature/atlas-v3`. Aucune fusion ni publication.

## Audit de départ

Les 104 fichiers de référence répartissent les règles entre React, les fonctions TypeScript pures et un moteur Python sans stockage serveur. IndexedDB conserve deux espaces. Le pont Node sur boucle locale contrôle l’origine, la taille et la commande. Les dates civiles françaises, les relations par identifiant, les contrôles de saisie et les sauvegardes permettent de conserver le format des fiches. Contrôle TypeScript, 29 tests Node et 12 tests Python réussis avant refonte.

Les prévisions directes comparent les méthodes par horizon sur des origines ordonnées. Le comportement dispose de peu d’observations et le classement sémantique provient de tests synthétiques. Le planificateur CP-SAT reste utile pour les créneaux contraints. La V2 sépare trop le simulateur, les décisions et les données de suivi. L’affichage chargé en indicateurs, l’orientation universitaire et le démarrage à froid des processus ML limitent son usage quotidien.

## Décisions

Conserver le socle testé et les moteurs spécialisés. Nouvelle scène, espace de stockage indépendant et extension versionnée, port 4183. Moteur conditionnel local et navigation indépendante des modèles lourds. Les fichiers restent des entrées inertes. Démonstration isolée et hypothèses explicites. Le budget d’animation dépend des capacités du poste.

## En cours

- Direction artistique, scène, navigation, mémoire et expérience de décision.
- En parallèle, compagnon procédural, voix locale, simulation et explications.
- À vérifier ensuite sur les deux espaces, dans un profil temporaire, avec mesures reproductibles et revue visuelle. Documentation et livraison après validation.
